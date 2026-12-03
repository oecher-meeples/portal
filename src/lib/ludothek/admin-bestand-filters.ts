import type { Prisma } from "@prisma/client";
import { UNSORTIERT_CODE } from "@/lib/inventory/codes";
import type { BestandExportFilters } from "@/lib/ludothek/bestand-export-config";

export type AdminBestandFilter =
  "ungeprueft" | "mangel" | "nicht-erfasst" | null;

export function gameCopyAdminWhere({
  showDeinventarised = false,
  filter = null,
}: {
  showDeinventarised?: boolean;
  filter?: AdminBestandFilter;
} = {}): Prisma.GameCopyWhereInput {
  const conditions: Prisma.GameCopyWhereInput[] = [];

  if (!showDeinventarised) {
    conditions.push({ status: { not: "DEINVENTARISED" } });
  }
  if (filter === "ungeprueft") {
    conditions.push({ needsCompletenessCheck: true });
  }
  if (filter === "mangel") {
    conditions.push({ status: "MAINTENANCE" });
  }
  if (filter === "nicht-erfasst") {
    conditions.push({
      holdings: { some: { endedAt: null, unit: { code: UNSORTIERT_CODE } } },
    });
  }

  if (conditions.length === 0) return {};
  return { AND: conditions };
}

const STALE_MONTHS: Record<string, number> = {
  aelter3: 3,
  aelter6: 6,
  aelter12: 12,
};

/**
 * Die in der Datenbank prüfbaren Filter des Bestands-Exports (#905). Zustand
 * und Standort entstehen erst im Code (Aufenthalt, Einheiten-Kette) und
 * laufen danach in `bestand-export-rows.ts`.
 */
export function bestandExportWhere(
  filters: BestandExportFilters,
  now: Date = new Date(),
): Prisma.GameCopyWhereInput {
  const { cycles } = filters;
  const conditions: Prisma.GameCopyWhereInput[] = [];

  if (filters.status.length > 0) {
    conditions.push({ status: { in: filters.status } });
  }
  if (cycles.pruefung === "geprueft") {
    conditions.push({ needsCompletenessCheck: false });
  }
  if (cycles.pruefung === "ungeprueft") {
    conditions.push({ needsCompletenessCheck: true });
  }
  const staleMonths = STALE_MONTHS[cycles.letztePruefung];
  if (staleMonths) {
    // Nie geprüfte Exemplare zählen mit: ihre Prüfung ist überfällig.
    const cutoff = new Date(now);
    cutoff.setMonth(cutoff.getMonth() - staleMonths);
    conditions.push({
      OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lt: cutoff } }],
    });
  }
  if (cycles.ean === "mit")
    conditions.push({ boardGame: { eans: { some: {} } } });
  if (cycles.ean === "ohne")
    conditions.push({ boardGame: { eans: { none: {} } } });
  if (cycles.bggId === "mit")
    conditions.push({ boardGame: { bggId: { not: null } } });
  if (cycles.bggId === "ohne") conditions.push({ boardGame: { bggId: null } });
  if (cycles.wert === "mit") conditions.push({ valueCents: { not: null } });
  if (cycles.wert === "ohne") conditions.push({ valueCents: null });
  if (cycles.art === "spiel")
    conditions.push({ boardGame: { kind: "BOARDGAME" } });
  if (cycles.art === "erweiterung") {
    conditions.push({ boardGame: { kind: "BOARDGAME_EXPANSION" } });
  }

  return conditions.length === 0 ? {} : { AND: conditions };
}
