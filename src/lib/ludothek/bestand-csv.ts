"use server";

import { findActionActor } from "@/lib/auth/action-guards";
import {
  buildBestandCsv,
  exportColumnLabel,
} from "@/lib/ludothek/bestand-csv-format";
import {
  EXPORT_COLUMN_BY_KEY,
  normalizeBestandExportConfig,
} from "@/lib/ludothek/bestand-export-config";
import { loadBestandExportTable } from "@/lib/ludothek/bestand-export-rows";
import { holderNameWithNickname } from "@/lib/ludothek/holder-name";
import { unitChainLabel } from "@/lib/ludothek/unit-chain";
import { prisma } from "@/lib/utils/prisma";

const PREVIEW_ROWS = 5;
const NO_PERMISSION = "Keine Berechtigung für den Bestands-Export.";
const NO_COLUMN = "Wähle mindestens eine Spalte.";

/**
 * Die Konfiguration kommt vom Client (Dialog oder Browser-Speicher) und wird
 * hier immer neu normalisiert — nie dem Wert vertrauen.
 */
async function loadTable(input: unknown) {
  const actor = (await findActionActor("games:manage"))?.user;
  if (!actor) return { error: NO_PERMISSION };
  const config = normalizeBestandExportConfig(input);
  if (config.columns.length === 0) return { error: NO_COLUMN };
  return { table: await loadBestandExportTable(config) };
}

/** Die CSV zur Konfiguration (#905). */
export async function exportBestandCsv(input: unknown) {
  const loaded = await loadTable(input);
  if ("error" in loaded) return { error: loaded.error };
  const { table } = loaded;
  return {
    success: true as const,
    filename: `bestand-export-${new Date().toISOString().slice(0, 10)}.csv`,
    csv: buildBestandCsv(table.columns, table.rows),
    count: table.rows.length,
  };
}

/** Die ersten Zeilen und die Gesamtzahl dessen, was `exportBestandCsv` schreibt. */
export async function previewBestandExport(input: unknown) {
  const loaded = await loadTable(input);
  if ("error" in loaded) return { error: loaded.error };
  const { table } = loaded;
  return {
    success: true as const,
    columns: table.columns.map((key) => ({
      key,
      label: exportColumnLabel(key),
      type: EXPORT_COLUMN_BY_KEY.get(key)?.type ?? "text",
    })),
    rows: table.rows
      .slice(0, PREVIEW_ROWS)
      .map((row) => row.map((cell) => cell.text)),
    total: table.rows.length,
  };
}

/**
 * Auswahl für den Standortfilter: Personen, bei denen gerade Exemplare liegen
 * oder die ein Regal verwahren (mit Mitgliedsname und Anzeigename), sowie die
 * Aufbewahrungseinheiten. Nur `games:manage` sieht echte Namen.
 */
export async function listBestandExportLocationOptions() {
  const actor = (await findActionActor("games:manage"))?.user;
  if (!actor) return { error: NO_PERMISSION };

  const [members, units] = await Promise.all([
    prisma.member.findMany({
      where: {
        OR: [
          { holdings: { some: { endedAt: null } } },
          { meeple: { keptUnits: { some: {} } } },
        ],
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        memberNumber: true,
        meeple: { select: { displayName: true } },
      },
    }),
    prisma.storageUnit.findMany({
      where: { retiredAt: null },
      select: { id: true, code: true, label: true, parentUnitId: true },
    }),
  ]);

  const unitById = new Map(units.map((unit) => [unit.id, unit]));
  const byLabel = (a: { label: string }, b: { label: string }) =>
    a.label.localeCompare(b.label, "de");

  return {
    success: true as const,
    people: members
      .map((member) => ({
        id: member.id,
        label: holderNameWithNickname(member),
      }))
      .sort(byLabel),
    units: units
      .map((unit) => ({
        id: unit.id,
        label: `${unitChainLabel(unit.id, unitById)} (${unit.code})`,
      }))
      .sort(byLabel),
  };
}
