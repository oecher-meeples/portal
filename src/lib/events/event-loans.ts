import { requireNoOpenDispute } from "@/lib/ludothek/holding-disputes";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/utils/prisma";
import { UserFacingError } from "@/lib/utils/action-result";
import { HoldingConflictError } from "@/lib/ludothek/errors";
import { isGameInEventRoom } from "@/lib/events/guest-area";
import { isEventRunning } from "@/lib/events/upcoming";
import { EVENT_LOAN_CORRECTION_THRESHOLD_MS } from "@/lib/events/event-loan-stats";
import {
  getOpenEventLoanFor,
  type EventLoanTarget,
} from "@/lib/events/event-loan-open";

export type { EventLoanTarget };
export type EventLoanConflictResolution = "close-previous" | "delete-previous";

/** Das Exemplar hat schon eine offene Event-Leihe (#721) — Daten für den Konfliktdialog. */
export class EventLoanConflictError extends UserFacingError {
  constructor(
    readonly open: {
      loanId: string;
      issuedAt: Date;
      issuedByName: string;
    },
  ) {
    super("Dieses Exemplar ist bereits verliehen.");
    this.name = "EventLoanConflictError";
  }
}

async function requireRunningEvent(eventId: string) {
  const event = await prisma.event.findUnique({
    where: { id: eventId },
    select: { id: true, startsAt: true, endsAt: true },
  });
  if (!event || !(await isEventRunning(event))) {
    throw new HoldingConflictError(
      "Herausgeben und Zurücknehmen geht nur während eines laufenden Events.",
    );
  }
}

/** Titel + Freigabe-Prüfung je Zieltyp; liefert die `boardGameId` der Leihe. */
async function resolveTarget(
  eventId: string,
  target: EventLoanTarget,
): Promise<{ boardGameId: string }> {
  if ("gameCopyId" in target) {
    const copy = await prisma.gameCopy.findUnique({
      where: { id: target.gameCopyId },
      select: { boardGameId: true, status: true },
    });
    if (!copy || copy.status !== "ACTIVE") {
      throw new HoldingConflictError("Exemplar wurde nicht gefunden.");
    }
    if (!(await isGameInEventRoom(target.gameCopyId, eventId))) {
      throw new HoldingConflictError(
        "Exemplar ist diesem Event nicht zugeordnet.",
      );
    }
    return { boardGameId: copy.boardGameId };
  }

  const entry = await prisma.privateGameCollectionEntry.findUnique({
    where: { id: target.privateEntryId },
    select: { boardGameId: true, meepleId: true },
  });
  if (!entry) {
    throw new HoldingConflictError("Privates Exemplar wurde nicht gefunden.");
  }
  const offered = await prisma.privateEventLoan.findUnique({
    where: {
      eventId_ownerMeepleId_boardGameId: {
        eventId,
        ownerMeepleId: entry.meepleId,
        boardGameId: entry.boardGameId,
      },
    },
    select: { status: true },
  });
  if (offered?.status !== "OFFERED") {
    throw new HoldingConflictError(
      "Dieses private Spiel ist für das Event nicht freigegeben.",
    );
  }
  return { boardGameId: entry.boardGameId };
}

/**
 * Gibt ein Exemplar an einen Gast heraus (#721) — personenfrei, getrennt von
 * `GameHolding`. Bei offener Leihe wirft sie `EventLoanConflictError`, außer
 * der Aufrufer gibt `onConflict` vor: die alte Zeile wird dann geschlossen
 * (`returnedAt = issuedAt + 3 min`, eine Erfassungsfehler-Dauer) oder
 * gelöscht, alles in einer Transaktion.
 */
export async function issueEventLoan({
  eventId,
  target,
  actorMeepleId,
  onConflict,
}: {
  eventId: string;
  target: EventLoanTarget;
  actorMeepleId: string;
  onConflict?: EventLoanConflictResolution;
}) {
  await requireRunningEvent(eventId);
  const { boardGameId } = await resolveTarget(eventId, target);

  try {
    return await prisma.$transaction(async (tx) => {
      const open = await getOpenEventLoanFor(target, tx);
      if (open) {
        if (!onConflict) {
          const issuedBy = await tx.meeple.findUnique({
            where: { id: open.issuedByMeepleId },
            select: { displayName: true },
          });
          throw new EventLoanConflictError({
            loanId: open.id,
            issuedAt: open.issuedAt,
            issuedByName: issuedBy?.displayName ?? "Unbekannt",
          });
        }
        if (onConflict === "close-previous") {
          await tx.eventLoan.update({
            where: { id: open.id },
            data: {
              returnedAt: new Date(
                open.issuedAt.getTime() + EVENT_LOAN_CORRECTION_THRESHOLD_MS,
              ),
              returnedByMeepleId: actorMeepleId,
            },
          });
        } else {
          await tx.eventLoan.delete({ where: { id: open.id } });
        }
      }

      if ("gameCopyId" in target) {
        await requireNoOpenDispute(tx, target.gameCopyId);
      }

      const loan = await tx.eventLoan.create({
        data: {
          eventId,
          boardGameId,
          issuedByMeepleId: actorMeepleId,
          ...("gameCopyId" in target
            ? { gameCopyId: target.gameCopyId }
            : { privateEntryId: target.privateEntryId }),
        },
      });
      if ("gameCopyId" in target) {
        await tx.gameCopy.update({
          where: { id: target.gameCopyId },
          data: { needsCompletenessCheck: true },
        });
      }
      return loan;
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new HoldingConflictError(
        "Dieses Exemplar wurde gerade anderweitig herausgegeben.",
      );
    }
    throw error;
  }
}

/** Nimmt ein Exemplar zurück (#721): schließt die offene Leihe dieses Exemplars. */
export async function returnEventLoan({
  eventId,
  target,
  actorMeepleId,
}: {
  eventId: string;
  target: EventLoanTarget;
  actorMeepleId: string;
}) {
  await requireRunningEvent(eventId);
  const open = await getOpenEventLoanFor(target);
  if (!open || open.eventId !== eventId) {
    throw new HoldingConflictError("Exemplar ist nicht verliehen.");
  }
  return prisma.eventLoan.update({
    where: { id: open.id },
    data: { returnedAt: new Date(), returnedByMeepleId: actorMeepleId },
  });
}

/**
 * Nimmt alle offenen Leihen eines Events auf einmal zurück (Info-Tab) —
 * auch nach Eventende, damit liegengebliebene Leihen aufgeräumt werden können.
 */
export async function returnAllEventLoans({
  eventId,
  actorMeepleId,
}: {
  eventId: string;
  actorMeepleId: string;
}) {
  const { count } = await prisma.eventLoan.updateMany({
    where: { eventId, returnedAt: null },
    data: { returnedAt: new Date(), returnedByMeepleId: actorMeepleId },
  });
  return { count };
}
