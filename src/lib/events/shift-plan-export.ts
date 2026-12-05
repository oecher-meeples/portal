import {
  buildRoleColumns,
  type RoleColumnGroup,
} from "@/lib/events/shift-plan";
import {
  boundaryIndex,
  buildDayShiftBoundaries,
  DEFAULT_SHIFT_SIZE_MINUTES,
} from "@/lib/events/shift-slots";

export type ExportShift = {
  dayId: string;
  roleId: string;
  roleName: string;
  capacity: number;
  targetStartsAt: Date;
  targetEndsAt: Date;
};

export type ExportBooking = {
  dayId: string;
  roleId: string;
  /** Meeple-/Gast-ID (`helperKey`) — nur gleiche Person wird verschmolzen. */
  helperId: string;
  /** Fertiger Anzeigename inkl. „ (Gast)" (`helperDisplayName`). */
  name: string;
  startsAt: Date;
  endsAt: Date;
  slotIndex: number | null;
  /** Noch nicht bestätigt (#1032) — nur die Webansicht setzt das. */
  unconfirmed?: boolean;
};

export type ExportBlock = {
  /** Meeple-/Gast-ID der Person — Schlüssel für Profilbilder im bunten Export. */
  helperId: string;
  column: number;
  startRow: number;
  rowSpan: number;
  label: string;
  unconfirmed?: boolean;
};

export type ExportGreyCell = {
  column: number;
  startRow: number;
  rowSpan: number;
};

export type ExportList = {
  roleName: string;
  names: string[];
  count: number;
  /** Dieselben Personen wie `names`, mit ID und Status (Webansicht, #1032). */
  helpers: { helperId: string; name: string; unconfirmed: boolean }[];
};

export type ExportDay = {
  dayId: string;
  date: Date;
  rangeStart: Date;
  /** Zeilenanfänge (je Schicht, #768); Zeilenzahl = `timeSlots.length`. */
  timeSlots: Date[];
  /** Zeilenenden — `timeSlotEnds[i]` gehört zu `timeSlots[i]`. */
  timeSlotEnds: Date[];
  /** Reguläre Schichtlänge in Minuten: Bezug für die Zeilenhöhe (eine kürzere
   * Schicht ist entsprechend niedriger). */
  regularMinutes: number;
  /** Planbare, aber unbesetzte Felder (schraffiert); ohne graue und belegte. */
  emptyCells: ExportGreyCell[];
  columns: RoleColumnGroup[];
  columnCount: number;
  blocks: ExportBlock[];
  greyCells: ExportGreyCell[];
  lists: ExportList[];
};

function rowOf(time: Date, boundaries: Date[]): number {
  return boundaryIndex(boundaries, time);
}

/** Zeilenhöhen eines Tages relativ zur regulären Schicht (kürzere Schicht =
 * niedriger) — gemeinsam für PDF und Webansicht. */
export function rowWeights(day: ExportDay): number[] {
  return day.timeSlots.map(
    (start, row) =>
      (day.timeSlotEnds[row].getTime() - start.getTime()) /
      60_000 /
      day.regularMinutes,
  );
}

/** Verschmilzt direkt aufeinanderfolgende Blöcke derselben Person je Spalte,
 * sofern sie denselben Bestätigungsstatus haben. */
function mergeAdjacent(
  blocks: (ExportBlock & { helperId: string })[],
): ExportBlock[] {
  const sorted = [...blocks].sort(
    (a, b) => a.column - b.column || a.startRow - b.startRow,
  );
  const merged: (ExportBlock & { helperId: string })[] = [];
  for (const block of sorted) {
    const last = merged.at(-1);
    if (
      last &&
      last.column === block.column &&
      last.helperId === block.helperId &&
      last.unconfirmed === block.unconfirmed &&
      last.startRow + last.rowSpan === block.startRow
    ) {
      last.rowSpan += block.rowSpan;
    } else {
      merged.push({ ...block });
    }
  }
  return merged;
}

/** Nicht vorgesehene Plätze: Spalte j ist in Zeile r grau, wenn weniger als
 * j+1 Stellen der Rolle dort geplant sind. */
function buildGreyCells(
  group: RoleColumnGroup,
  roleShifts: ExportShift[],
  boundaries: Date[],
  rowCount: number,
): ExportGreyCell[] {
  const cells: ExportGreyCell[] = [];
  for (let slot = 0; slot < group.capacity; slot++) {
    let runStart: number | null = null;
    const flush = (end: number) => {
      if (runStart !== null) {
        cells.push({
          column: group.startColumn + slot,
          startRow: runStart,
          rowSpan: end - runStart,
        });
        runStart = null;
      }
    };
    for (let row = 0; row < rowCount; row++) {
      // Mitte der Schicht-Zeile: ein Zielfenster, das nur einen Teil der
      // Zeile abdeckt, zählt sie mit (#768).
      const rowMid =
        (boundaries[row].getTime() + boundaries[row + 1].getTime()) / 2;
      const active = roleShifts
        .filter(
          (shift) =>
            shift.targetStartsAt.getTime() <= rowMid &&
            shift.targetEndsAt.getTime() > rowMid,
        )
        .reduce((sum, shift) => sum + shift.capacity, 0);
      if (active <= slot) {
        runStart ??= row;
      } else {
        flush(row);
      }
    }
    flush(rowCount);
  }
  return cells;
}

/** Spalte je Buchung: gesetzter `slotIndex`, sonst erste freie Spalte der
 * Rolle (greedy nach Startzeit). */
function placeBookings(
  group: RoleColumnGroup,
  bookings: ExportBooking[],
  boundaries: Date[],
): (ExportBlock & { helperId: string })[] {
  const columnEnds: number[] = Array.from({ length: group.capacity }, () => -1);
  const placed: (ExportBlock & { helperId: string })[] = [];
  const sorted = [...bookings].sort(
    (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
  );
  for (const booking of sorted) {
    const startRow = Math.max(0, rowOf(booking.startsAt, boundaries));
    const endRow = Math.max(startRow + 1, rowOf(booking.endsAt, boundaries));
    let slot =
      booking.slotIndex !== null &&
      booking.slotIndex >= 0 &&
      booking.slotIndex < group.capacity &&
      columnEnds[booking.slotIndex] <= startRow
        ? booking.slotIndex
        : columnEnds.findIndex((end) => end <= startRow);
    if (slot < 0) slot = columnEnds.indexOf(Math.min(...columnEnds));
    columnEnds[slot] = endRow;
    placed.push({
      column: group.startColumn + slot,
      startRow,
      rowSpan: endRow - startRow,
      label: booking.name,
      helperId: booking.helperId,
      ...(booking.unconfirmed && { unconfirmed: true }),
    });
  }
  return placed;
}

/** Planbare Felder ohne Block: weder grau noch von einem Block belegt, je
 * Spalte zu senkrechten Läufen zusammengefasst. */
function buildEmptyCells(
  columnCount: number,
  rowCount: number,
  greyCells: ExportGreyCell[],
  blocks: ExportBlock[],
): ExportGreyCell[] {
  const taken = Array.from({ length: columnCount }, () =>
    Array.from({ length: rowCount }, () => false),
  );
  for (const cell of [...greyCells, ...blocks]) {
    for (let row = cell.startRow; row < cell.startRow + cell.rowSpan; row++) {
      if (taken[cell.column]?.[row] !== undefined)
        taken[cell.column][row] = true;
    }
  }
  const cells: ExportGreyCell[] = [];
  for (let column = 0; column < columnCount; column++) {
    let runStart: number | null = null;
    for (let row = 0; row <= rowCount; row++) {
      const free = row < rowCount && !taken[column][row];
      if (free && runStart === null) runStart = row;
      if (!free && runStart !== null) {
        cells.push({ column, startRow: runStart, rowSpan: row - runStart });
        runStart = null;
      }
    }
  }
  return cells;
}

/**
 * Seitenmodell des Schichtplan-Exports (#697): je Event-Tag ein Raster mit
 * Rollen-Spalten, verschmolzenen Personenblöcken, grauen Feldern und den
 * Namenslisten der zugewiesenen Helfer von Rollen ohne Schichtplanung
 * (Erklärer/Aufbau/Abbau, `capacity = 0`).
 * Tage ohne Schichten entfallen. Rein, ohne Prisma/PDF.
 */
export function buildExportDays(
  days: { id: string; date: Date }[],
  shifts: ExportShift[],
  bookings: ExportBooking[],
  shiftSizeMinutes = DEFAULT_SHIFT_SIZE_MINUTES,
): ExportDay[] {
  const result: ExportDay[] = [];
  for (const day of days) {
    const dayShifts = shifts.filter((shift) => shift.dayId === day.id);
    if (dayShifts.length === 0) continue;

    const gridShifts = dayShifts.filter((shift) => shift.capacity > 0);
    const listRoles = new Map<string, string>();
    for (const shift of dayShifts) {
      if (shift.capacity === 0) listRoles.set(shift.roleId, shift.roleName);
    }
    const lists: ExportList[] = [...listRoles].map(([roleId, roleName]) => {
      // Zugewiesene Helfer der Rolle (Füller, ganze Verfügbarkeit).
      const helpers = bookings
        .filter((b) => b.dayId === day.id && b.roleId === roleId)
        .map(({ helperId, name, unconfirmed = false }) => ({
          helperId,
          name,
          unconfirmed,
        }))
        .sort((a, b) => a.name.localeCompare(b.name, "de"));
      const names = helpers.map((helper) => helper.name);
      return { roleName, names, count: names.length, helpers };
    });

    const columns = buildRoleColumns(gridShifts);
    const boundaries = buildDayShiftBoundaries(
      day,
      dayShifts,
      shiftSizeMinutes,
    );
    const timeSlots = boundaries.slice(0, -1);
    const rowCount = timeSlots.length;

    const blocks: ExportBlock[] = [];
    const greyCells: ExportGreyCell[] = [];
    for (const group of columns) {
      const roleBookings = bookings.filter(
        (b) => b.dayId === day.id && b.roleId === group.roleId,
      );
      blocks.push(
        ...mergeAdjacent(placeBookings(group, roleBookings, boundaries)),
      );
      greyCells.push(
        ...buildGreyCells(
          group,
          gridShifts.filter((s) => s.roleId === group.roleId),
          boundaries,
          rowCount,
        ),
      );
    }

    const columnCount = columns.reduce((sum, group) => sum + group.capacity, 0);
    result.push({
      dayId: day.id,
      date: day.date,
      rangeStart: boundaries[0],
      timeSlots,
      timeSlotEnds: boundaries.slice(1),
      regularMinutes: shiftSizeMinutes,
      emptyCells: buildEmptyCells(columnCount, rowCount, greyCells, blocks),
      columns,
      columnCount,
      blocks,
      greyCells,
      lists,
    });
  }
  return result;
}
