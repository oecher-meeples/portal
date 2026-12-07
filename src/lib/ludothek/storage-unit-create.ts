import type { StorageUnitKind } from "@prisma/client";
import { prisma, type DbClient } from "@/lib/utils/prisma";
import { nextUnitCode } from "@/lib/inventory/codes";

export type InsertStorageUnitInput = {
  kind: StorageUnitKind;
  label: string;
  /** Explicit code (e.g. from a pre-printed label) — auto-generated via
   * `nextUnitCode` when omitted, see #121/#122. */
  code?: string;
  keeperMeepleId?: string | null;
  parentUnitId?: string | null;
  locationNote?: string | null;
  /** Markiert ein für dieses Event angelegtes Event-Regal (#756). */
  createdForEventId?: string | null;
};

/** Event-Einheiten teilen den Box-Zähler (#738) — beim Zählen mitnehmen. */
function codeFamily(kind: StorageUnitKind): StorageUnitKind[] {
  return kind === "SHELF"
    ? ["SHELF"]
    : ["BOX", "EVENT", "COMPARTMENT", "DIGITAL"];
}

/** Legt eine Einheit an (Label-/Code-Prüfung, fortlaufender Code) — ohne Rechteprüfung, die liegt beim Aufrufer. */
export async function insertStorageUnit(
  input: InsertStorageUnitInput,
  tx: DbClient = prisma,
) {
  const label = input.label.trim();
  if (!label) {
    return { error: "Bitte ein Label angeben." };
  }

  const explicitCode = input.code?.trim();
  let code: string;
  if (explicitCode) {
    const existing = await tx.storageUnit.findUnique({
      where: { code: explicitCode },
      select: { id: true },
    });
    if (existing) {
      return { error: `Der Code „${explicitCode}“ ist bereits vergeben.` };
    }
    code = explicitCode;
  } else {
    const existingCodes = (
      await tx.storageUnit.findMany({
        where: { kind: { in: codeFamily(input.kind) } },
        select: { code: true },
      })
    ).map((u) => u.code);
    code = nextUnitCode(input.kind, existingCodes);
  }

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
