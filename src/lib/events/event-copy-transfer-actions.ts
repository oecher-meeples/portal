"use server";

import { revalidatePath } from "next/cache";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { toResult } from "@/lib/utils/action-result";
import {
  addCopyToEvent,
  listEventAddTargets,
  listEventRemoveTargets,
  removeCopyFromEvent,
} from "@/lib/events/event-copy-transfer";

/** `event:games` (dauerhaft oder Helferrolle) oder `games:manage` — bewusst ohne `event:operate` (#1045). */
function requireEventMove(eventId: string) {
  return requireActionPermission(["event:games", "games:manage"], {
    eventRole: { eventId },
  });
}

function revalidateViews() {
  revalidatePath("/event-ausleihe");
  revalidatePath("/ludothek", "layout");
  revalidatePath("/admin/bestand");
}

export async function listEventAddTargetsAction(eventId: string) {
  await requireEventMove(eventId);
  return listEventAddTargets(eventId);
}

export async function listEventRemoveTargetsAction(eventId: string) {
  await requireEventMove(eventId);
  return listEventRemoveTargets();
}

export async function addCopyToEventAction(
  eventId: string,
  gameCopyId: string,
  toUnitId: string,
) {
  const { meeple } = await requireEventMove(eventId);
  return toResult(
    () =>
      addCopyToEvent({
        eventId,
        gameCopyId,
        toUnitId,
        actorMeepleId: meeple.id,
      }),
    revalidateViews,
  );
}

export async function removeCopyFromEventAction(
  eventId: string,
  gameCopyId: string,
  toUnitId: string,
) {
  const { meeple } = await requireEventMove(eventId);
  return toResult(
    () =>
      removeCopyFromEvent({
        eventId,
        gameCopyId,
        toUnitId,
        actorMeepleId: meeple.id,
      }),
    revalidateViews,
  );
}
