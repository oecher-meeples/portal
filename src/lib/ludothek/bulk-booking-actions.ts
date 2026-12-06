"use server";

import { revalidatePath } from "next/cache";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { prisma } from "@/lib/utils/prisma";
import { toResult } from "@/lib/utils/action-result";
import {
  planBulkBooking,
  runBulkBooking,
  type BulkBooking,
  type BulkKind,
} from "@/lib/ludothek/bulk-booking";

/** Ausgeben an andere ist Sache des Spielewarts, alles Übrige darf, wer
 * ausleihen darf — wie bei den Einzelaktionen. */
function requireBulkPermission(kind: BulkKind) {
  return requireActionPermission(
    kind === "hand-out" ? "games:manage" : "ludothek:borrow",
  );
}

/** Zahlen für den Dialog, bevor gebucht wird (#1042). */
export async function previewBulkBooking(
  gameCopyIds: string[],
  kind: BulkKind,
  targetUnitId?: string,
) {
  await requireBulkPermission(kind);
  const { movable, skipped } = await planBulkBooking(
    prisma,
    gameCopyIds,
    kind,
    targetUnitId,
  );
  return { movableCount: movable.length, skipped };
}

export async function bookInBulk(gameCopyIds: string[], booking: BulkBooking) {
  const { meeple, member } = await requireBulkPermission(booking.kind);

  const result = await toResult(() =>
    runBulkBooking({
      gameCopyIds,
      booking,
      actor: { meepleId: meeple.id, memberId: member?.id ?? null },
    }),
  );
  if ("error" in result) return result;
  const bookedIds = result.value ?? [];
  if (bookedIds.length === 0) return { error: "Kein Spiel ließ sich buchen." };

  revalidatePath("/admin/einheiten", "layout");
  revalidatePath("/ludothek");
  revalidatePath("/admin/bestand");
  return { success: true as const, bookedIds };
}
