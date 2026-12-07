import type { StorageUnitKind } from "@prisma/client";
import { prisma, type DbClient } from "@/lib/utils/prisma";
import { isCurrentUnitCode, normalizeUnitCode } from "@/lib/inventory/codes";
import {
  allocateUnitCode,
  isUnitCodeTaken,
} from "@/lib/ludothek/unit-code-lookup";

export type InsertStorageUnitInput = {
  kind: StorageUnitKind;
  label: string;
  /** Explicit code (e.g. from a pre-printed label) — auto-generated via
   * `allocateUnitCode` when omitted, see #121/#122. */
  code?: string;
  keeperMeepleId?: string | null;
  parentUnitId?: string | null;
  locationNote?: string | null;
  /** Markiert ein für dieses Event angelegtes Event-Regal (#756). */
  createdForEventId?: string | null;
};

/** Legt eine Einheit an (Label-/Code-Prüfung, fortlaufender Code) — ohne Rechteprüfung, die liegt beim Aufrufer. */
export async function insertStorageUnit(
  input: InsertStorageUnitInput,
  tx: DbClient = prisma,
) {
  const label = input.label.trim();
  if (!label) {
    return { error: "Bitte ein Label angeben." };
  }

  const explicitCode = input.code?.trim()
    ? normalizeUnitCode(input.code)
    : undefined;
  if (explicitCode && !isCurrentUnitCode(explicitCode)) {
    // Alte Präfixe (`OM-BOX-…`) leben nur als Alias weiter (#1120).
    return { error: "Neue Einheiten bekommen nur OM-E-Codes." };
  }
  if (explicitCode && (await isUnitCodeTaken(explicitCode, tx))) {
    return { error: `Der Code „${explicitCode}“ ist bereits vergeben.` };
  }
  const code = explicitCode ?? (await allocateUnitCode(tx));

  const unit = await tx.storageUnit.create({
    data: {
      code,
      kind: input.kind,
      label,
      keeperMeepleId: input.keeperMeepleId ?? null,
      parentUnitId: input.parentUnitId ?? null,
      locationNote: input.locationNote ?? null,
      createdForEventId: input.createdForEventId ?? null,
    },
  });
  return { success: true as const, id: unit.id, code: unit.code };
}
