import type { ShelfCategory, StorageUnitKind } from "@prisma/client";
import { prisma } from "@/lib/utils/prisma";
import { normalizeUnitCode } from "@/lib/inventory/codes";
import {
  changeUnitCode,
  isUnitCodeTaken,
} from "@/lib/ludothek/unit-code-lookup";

export type UpdateStorageUnitInput = {
  label: string;
  locationNote?: string | null;
  /** Feste Regal-Kategorie (#276) — `null`/`undefined` löscht sie wieder. */
  category?: ShelfCategory | null;
  /** Neuer Code (#1120); der bisherige wird Alias. Ohne Angabe bleibt er. */
  code?: string;
  /** Neue Art (#1120); `EVENT` ist weder wähl- noch änderbar. */
  kind?: StorageUnitKind;
  /** Sperre und „Kann Spiele aufnehmen“ (#1113); ohne Angabe unverändert. */
  locked?: boolean;
  acceptsGames?: boolean;
};

/** „Bearbeiten“ einer Einheit — ohne Rechteprüfung, die liegt beim
 * Aufrufer. Der Code bleibt beim Wechsel der Art unverändert. */
export async function updateStorageUnitDetails(
  id: string,
  input: UpdateStorageUnitInput,
): Promise<{ success: true } | { error: string }> {
  const label = input.label.trim();
  if (!label) return { error: "Bitte ein Label angeben." };

  const unit = await prisma.storageUnit.findUnique({
    where: { id },
    select: { id: true, code: true, kind: true },
  });
  if (!unit) return { error: "Einheit nicht gefunden." };

  const kind = input.kind ?? unit.kind;
  if (kind !== unit.kind && (kind === "EVENT" || unit.kind === "EVENT")) {
    return { error: "Die Art einer Event-Einheit lässt sich nicht ändern." };
  }

  const code = input.code?.trim() ? normalizeUnitCode(input.code) : unit.code;
  if (code !== unit.code && (await isUnitCodeTaken(code, prisma, unit.id))) {
    return { error: `Der Code „${code}“ ist bereits vergeben.` };
  }

  await prisma.$transaction(async (tx) => {
    if (code !== unit.code) await changeUnitCode(unit, code, tx);
    await tx.storageUnit.update({
      where: { id },
      data: {
        label,
        kind,
        locationNote: input.locationNote ?? null,
        category: input.category ?? null,
        locked: input.locked,
        acceptsGames: input.acceptsGames,
      },
    });
  });
  return { success: true };
}
