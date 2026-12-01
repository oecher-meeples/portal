import type { DbClient } from "@/lib/utils/prisma";

function nameKey(name: string) {
  return name.trim().toLowerCase();
}

/**
 * „Nie Datenverlust“ im BGG-Abgleich (#883): jeder zur Wahl stehende Titel, der
 * weder Haupt- noch Sekundärtitel geworden ist, bleibt als Alternativname.
 * Schon vorhandene Namen werden nicht doppelt angelegt.
 */
export async function keepAsAlternateNames(
  tx: DbClient,
  boardGameId: string,
  candidates: readonly string[],
  titles: readonly (string | null | undefined)[],
) {
  if (candidates.length === 0) return;

  const existing = await tx.boardGameAlternateName.findMany({
    where: { boardGameId },
    select: { name: true },
  });
  const taken = new Set(
    [...existing.map((row) => row.name), ...titles.map((t) => t ?? "")].map(
      nameKey,
    ),
  );

  const missing: string[] = [];
  for (const candidate of candidates) {
    const key = nameKey(candidate);
    if (!key || taken.has(key)) continue;
    taken.add(key);
    missing.push(candidate.trim());
  }
  if (missing.length === 0) return;

  await tx.boardGameAlternateName.createMany({
    data: missing.map((name) => ({ boardGameId, name })),
  });
}
