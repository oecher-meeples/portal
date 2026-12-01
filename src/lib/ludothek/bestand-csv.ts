"use server";

import { findActionActor } from "@/lib/auth/action-guards";
import {
  buildAdminBoardGameRows,
  type AdminBoardGameRow,
} from "@/lib/ludothek/admin-bestand-rows";
import {
  buildBestandCsv,
  type BestandCsvRow,
} from "@/lib/ludothek/bestand-csv-format";
import { formatValueCents } from "@/lib/ludothek/game-copy-acquisition";
import { isLoanHolding } from "@/lib/ludothek/holding-settlement";
import { formatDate } from "@/lib/utils/format";
import { prisma } from "@/lib/utils/prisma";

export type BestandCsvScope = "filtered" | "all" | "all-with-deinventarised";

/**
 * Was `AdminBoardGameRow` nicht schon trägt (#899): neueste Prüfnotiz, die
 * offene Ausleihe und die letzte Einlagerung — in einer Query für alle
 * exportierten Exemplare statt einer pro Zeile.
 */
async function loadExportDetails(copyIds: string[]) {
  const copies = await prisma.gameCopy.findMany({
    where: { id: { in: copyIds } },
    select: {
      id: true,
      lastCheckedAt: true,
      checks: {
        orderBy: { checkedAt: "desc" },
        take: 1,
        select: { note: true },
      },
      holdings: {
        where: { OR: [{ endedAt: null }, { unitId: { not: null } }] },
        orderBy: { startedAt: "desc" },
        select: {
          endedAt: true,
          unitId: true,
          vereinsmitgliedId: true,
          origin: true,
          startedAt: true,
        },
      },
    },
  });
  return new Map(
    copies.map((copy) => {
      const open = copy.holdings.find((h) => h.endedAt === null);
      const lastStored = copy.holdings.find((h) => h.unitId !== null);
      return [
        copy.id,
        {
          lastCheckedAt: copy.lastCheckedAt,
          lastCheckNote: copy.checks[0]?.note ?? null,
          loanedAt: open && isLoanHolding(open) ? open.startedAt : null,
          lastStoredAt: lastStored?.startedAt ?? null,
        },
      ];
    }),
  );
}

async function toCsvRows(rows: AdminBoardGameRow[]): Promise<BestandCsvRow[]> {
  const details = await loadExportDetails(rows.map((row) => row.id));
  return rows.map((row) => {
    const detail = details.get(row.id);
    const loanedAt = detail?.loanedAt ?? null;
    return {
      inventoryNumber: row.inventoryNumber,
      title: row.title,
      lastCheckedAt: detail?.lastCheckedAt
        ? formatDate(detail.lastCheckedAt)
        : null,
      lastCheckNote: detail?.lastCheckNote ?? null,
      location: row.locationChain,
      loanedBy: loanedAt ? row.responsibleName : null,
      loanedAt: loanedAt ? formatDate(loanedAt) : null,
      value: row.valueCents == null ? null : formatValueCents(row.valueCents),
      lastStoredAt: detail?.lastStoredAt
        ? formatDate(detail.lastStoredAt)
        : null,
    };
  });
}

/**
 * "filtered" exportiert genau die Exemplare, die der Browser gerade zeigt
 * (`filteredCopyIds`), lädt deren Daten aber serverseitig neu (#899). "all"
 * und "all-with-deinventarised" laden den ganzen Bestand.
 */
export async function exportBestandCsv(
  scope: BestandCsvScope,
  filteredCopyIds?: string[],
) {
  const actor = (await findActionActor("games:manage"))?.user;
  if (!actor) {
    return { error: "Keine Berechtigung für den Bestands-Export." };
  }

  if (scope === "filtered") {
    const rows = await buildAdminBoardGameRows({
      showDeinventarised: true,
      copyIds: filteredCopyIds ?? [],
      nameWithNickname: true,
    });
    return {
      success: true as const,
      filename: "bestand-gefiltert.csv",
      csv: buildBestandCsv(await toCsvRows(rows)),
    };
  }

  const showDeinventarised = scope === "all-with-deinventarised";
  const rows = await buildAdminBoardGameRows({
    showDeinventarised,
    nameWithNickname: true,
  });

  return {
    success: true as const,
    filename: showDeinventarised
      ? "bestand-mit-deinventarisierten.csv"
      : "bestand-vollstaendig.csv",
    csv: buildBestandCsv(await toCsvRows(rows)),
  };
}
