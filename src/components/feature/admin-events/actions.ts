"use server";

import { revalidatePath } from "next/cache";
import type { EventVisibility, HelperPhase } from "@prisma/client";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import { uniqueSlug } from "@/lib/utils/slug";
import { HELPER_PHASE_ORDER } from "@/lib/events/helper-phase";
import { scannerModeHref } from "@/lib/ludothek/scanner-modes";
import {
  DEFAULT_OPENING_END,
  DEFAULT_OPENING_START,
  berlinTimeOnDay,
  enumerateEventDates,
  endOfUtcDay,
} from "@/lib/events/event-days";
import {
  eventUnitHasGames,
  syncEventUnit,
} from "@/lib/ludothek/event-unit-lifecycle";

export type EventInput = {
  title: string;
  startsAt: Date;
  endsAt?: Date | null;
  location?: string | null;
  visibility?: EventVisibility;
  /** „Vereinsspiele dabei“ (#755); `undefined` lässt den Wert beim Ändern unverändert. */
  hasClubGames?: boolean;
};

/** Bring `EventDay` in sync with the (possibly changed) `startsAt`/`endsAt` range:
 * add rows for newly-added dates, drop rows for dates that fell out of range.
 * New days get the default opening time 10:00–22:00 (#811); existing days keep
 * their already-set opening times. */
async function syncEventDays(eventId: string, input: EventInput) {
  const dates = enumerateEventDates(input.startsAt, input.endsAt ?? null);

  await prisma.eventDay.deleteMany({
    where: { eventId, date: { notIn: dates } },
  });
  await prisma.eventDay.createMany({
    data: dates.map((date) => ({
      eventId,
      date,
      startsAt: berlinTimeOnDay(date, DEFAULT_OPENING_START),
      endsAt: berlinTimeOnDay(date, DEFAULT_OPENING_END),
    })),
    skipDuplicates: true,
  });
}

async function uniqueEventSlug(title: string, excludeId?: string) {
  return uniqueSlug(
    title,
    async (slug) => {
      const existing = await prisma.event.findUnique({
        where: { slug },
        select: { id: true },
      });
      return existing !== null && existing.id !== excludeId;
    },
    "event",
  );
}

function validateEventInput(input: EventInput) {
  if (!input.title.trim()) {
    return "Bitte einen Titel angeben.";
  }
  if (!input.startsAt) {
    return "Bitte einen Start-Zeitpunkt angeben.";
  }
  if (input.endsAt && input.endsAt < input.startsAt) {
    return "Das Ende darf nicht vor dem Start liegen.";
  }
  return null;
}

export async function createEvent(input: EventInput) {
  await requireActionPermission("events:manage");

  const validationError = validateEventInput(input);
  if (validationError) {
    return { error: validationError };
  }

  const title = input.title.trim();
  const slug = await uniqueEventSlug(title);

  const event = await prisma.event.create({
    data: {
      slug,
      title,
      startsAt: input.startsAt,
      endsAt: input.endsAt ? endOfUtcDay(input.endsAt) : null,
      location: input.location || null,
      // Neue Events starten in der Planungsphase (#680); später ändert nur
      // setEventHelperPhase die Helfersichtbarkeit.
      helperPhase: "PLANNING",
      visibility: input.visibility ?? "DRAFT",
      hasClubGames: input.hasClubGames ?? false,
    },
  });
  await syncEventDays(event.id, input);
  await syncEventUnit(event);

  revalidatePath("/admin/events");
  return { success: true as const, id: event.id, slug: event.slug };
}

export async function updateEvent(id: string, input: EventInput) {
  await requireActionPermission("events:manage");

  const validationError = validateEventInput(input);
  if (validationError) {
    return { error: validationError };
  }

  if (input.hasClubGames === false) {
    const current = await prisma.event.findUnique({
      where: { id },
      select: { hasClubGames: true },
    });
    if (current?.hasClubGames) {
      const { hasGames, unitId } = await eventUnitHasGames(id);
      if (hasGames) {
        return {
          error:
            "Vereinsspiele können nicht ausgeschaltet werden, solange noch Spiele in der Event-Einheit liegen. Die Spiele müssen zuerst umgelagert werden.",
          moveGamesHref: unitId ? scannerModeHref("uebergeben", unitId) : null,
        };
      }
    }
  }

  const title = input.title.trim();
  const slug = await uniqueEventSlug(title, id);

  const updated = await prisma.event.update({
    where: { id },
    data: {
      slug,
      title,
      startsAt: input.startsAt,
      endsAt: input.endsAt ? endOfUtcDay(input.endsAt) : null,
      location: input.location || null,
      visibility: input.visibility ?? "DRAFT",
      ...(input.hasClubGames === undefined
        ? {}
        : { hasClubGames: input.hasClubGames }),
    },
  });
  await syncEventDays(id, input);
  await syncEventUnit(updated);

  revalidatePath("/admin/events");
  return { success: true as const };
}

export async function deleteEvent(id: string) {
  await requireActionPermission("events:manage");

  const [shiftCount, itemCount] = await Promise.all([
    prisma.shift.count({ where: { eventId: id } }),
    prisma.fleaMarketItem.count({ where: { eventId: id } }),
  ]);

  if (shiftCount > 0 || itemCount > 0) {
    return {
      error:
        "Dieses Event hat noch Schichten oder Flohmarkt-Artikel — erst diese entfernen.",
    };
  }

  await prisma.event.delete({ where: { id } });

  revalidatePath("/admin/events");
  return { success: true as const };
}

/**
 * Setzt die Helfersichtbarkeit (#676) — geteilt vom Schalter "Schichten
 * anfragen" und der Stammdaten-Combobox, damit beide dasselbe Feld über
 * dieselbe Logik schreiben. Zurückschalten blendet Zuweisungen nur aus,
 * `confirmedAt` bleibt erhalten.
 */
export async function setEventHelperPhase(eventId: string, phase: HelperPhase) {
  await requireActionPermission("events:manage");

  if (!HELPER_PHASE_ORDER.includes(phase)) {
    return { error: "Ungültige Helfersichtbarkeit." };
  }

  await prisma.event.update({
    where: { id: eventId },
    data: { helperPhase: phase },
  });

  revalidatePath("/admin/events");
  revalidatePath(`/admin/events/${eventId}`);
  revalidatePath("/helfer");
  return { success: true as const };
}
