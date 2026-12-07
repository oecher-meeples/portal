import { prisma, type DbClient } from "@/lib/utils/prisma";
import { matchesUnitCode, nextUnitCode } from "@/lib/inventory/codes";

/**
 * Einheiten-Codes und ihre Aliase (#1120): Ein Code löst erst über
 * `StorageUnit.code`, dann über `StorageUnitCodeAlias` auf — gedruckte
 * Etiketten mit altem Code funktionieren weiter. Code und Aliase sind
 * zusammen eindeutig.
 */

/** Id der Einheit zu einem (bereits normalisierten) Code — erst der
 * aktuelle Code, dann ein Alias. */
export async function findUnitIdByCode(
  code: string,
  tx: DbClient = prisma,
): Promise<string | null> {
  const unit = await tx.storageUnit.findUnique({
    where: { code },
    select: { id: true },
  });
  if (unit) return unit.id;
  const alias = await tx.storageUnitCodeAlias.findUnique({
    where: { code },
    select: { storageUnitId: true },
  });
  return alias?.storageUnitId ?? null;
}

/** Ist `code` schon als Code oder Alias vergeben? Aliase von `exceptUnitId`
 * zählen nicht — eine Einheit darf zu einem eigenen alten Code zurück. */
export async function isUnitCodeTaken(
  code: string,
  tx: DbClient = prisma,
  exceptUnitId?: string,
): Promise<boolean> {
  const [unit, alias] = await Promise.all([
    tx.storageUnit.findUnique({ where: { code }, select: { id: true } }),
    tx.storageUnitCodeAlias.findUnique({
      where: { code },
      select: { storageUnitId: true },
    }),
  ]);
  if (unit) return unit.id !== exceptUnitId;
  return alias !== null && alias.storageUnitId !== exceptUnitId;
}

/** Nächster freier `OM-E-`-Code; Aliase zählen mit, damit ein einmal
 * vergebener Code nie wieder auftaucht. */
export async function allocateUnitCode(tx: DbClient = prisma) {
  const [units, aliases] = await Promise.all([
    tx.storageUnit.findMany({
      where: { code: { startsWith: "OM-E-" } },
      select: { code: true },
    }),
    tx.storageUnitCodeAlias.findMany({
      where: { code: { startsWith: "OM-E-" } },
      select: { code: true },
    }),
  ]);
  return nextUnitCode([...units, ...aliases].map((row) => row.code));
}

/** Gibt einer Einheit einen neuen Code; der bisherige wird Alias. War der
 * neue Code ein eigener Alias, verschwindet dieser Alias. */
export async function changeUnitCode(
  unit: { id: string; code: string },
  newCode: string,
  tx: DbClient,
) {
  await tx.storageUnitCodeAlias.deleteMany({
    where: { code: newCode, storageUnitId: unit.id },
  });
  await tx.storageUnit.update({
    where: { id: unit.id },
    data: { code: newCode },
  });
  await tx.storageUnitCodeAlias.create({
    data: { code: unit.code, storageUnitId: unit.id },
  });
}

export type UnitAliasMatch = {
  id: string;
  code: string;
  label: string;
  alias: string;
};

/** „Aliase laden“ (#1120): aktive Einheiten, deren alter Code zur Eingabe
 * passt — Präfix optional wie bei der Code-Suche. */
export async function searchUnitsByAlias(
  query: string,
  tx: DbClient = prisma,
): Promise<UnitAliasMatch[]> {
  if (!query.trim()) return [];
  const aliases = await tx.storageUnitCodeAlias.findMany({
    where: { storageUnit: { retiredAt: null } },
    select: {
      code: true,
      storageUnit: { select: { id: true, code: true, label: true } },
    },
    orderBy: { code: "asc" },
  });
  return aliases
    .filter((alias) => matchesUnitCode(query, alias.code))
    .map((alias) => ({ ...alias.storageUnit, alias: alias.code }));
}
