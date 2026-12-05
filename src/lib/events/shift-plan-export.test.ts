import { describe, expect, it } from "vitest";
import { buildExportDays } from "./shift-plan-export";

const at = (day: number, h: number, m = 0) => new Date(2026, 11, day, h, m);
const day = (id: string, d: number) => ({ id, date: new Date(2026, 11, d) });

const kitchen = (dayId: string, from: number, to: number, capacity = 1) => ({
  dayId,
  roleId: "kueche",
  roleName: "Küche",
  capacity,
  targetStartsAt: at(4, from),
  targetEndsAt: at(4, to),
});

const booking = (
  helperId: string,
  from: number,
  to: number,
  extra: Record<string, unknown> = {},
) => ({
  dayId: "d1",
  roleId: "kueche",
  helperId,
  name: helperId,
  startsAt: at(4, from),
  endsAt: at(4, to),
  slotIndex: null,
  ...extra,
});

const listed = (dayId: string, roleId: string, name: string) => ({
  dayId,
  roleId,
  helperId: name,
  name,
  startsAt: at(4, 10),
  endsAt: at(4, 18),
  slotIndex: null,
});

describe("buildExportDays", () => {
  it("omits days without shifts", () => {
    const result = buildExportDays(
      [day("d1", 4), day("d2", 5)],
      [kitchen("d1", 10, 12)],
      [],
    );
    expect(result.map((d) => d.dayId)).toEqual(["d1"]);
  });

  it("uses one row per 2h shift without ±1h padding (#768)", () => {
    const [result] = buildExportDays(
      [day("d1", 4)],
      [kitchen("d1", 10, 12)],
      [],
    );
    expect(result.timeSlots).toHaveLength(1);
    expect(result.timeSlots[0]).toEqual(at(4, 10));
  });

  it("merges adjacent blocks of the same person into one", () => {
    const [result] = buildExportDays(
      [day("d1", 4)],
      [kitchen("d1", 10, 14)],
      [booking("anna", 10, 12), booking("anna", 12, 14)],
    );
    expect(result.blocks).toEqual([
      { column: 0, startRow: 0, rowSpan: 2, label: "anna", helperId: "anna" },
    ]);
  });

  it("does not merge different people and spreads them over columns", () => {
    const [result] = buildExportDays(
      [day("d1", 4)],
      [kitchen("d1", 10, 14, 2)],
      [booking("anna", 10, 14), booking("ben", 10, 12)],
    );
    expect(result.columnCount).toBe(2);
    expect(result.blocks.map((b) => [b.label, b.column])).toEqual([
      ["anna", 0],
      ["ben", 1],
    ]);
  });

  it("greys out places that are not planned", () => {
    const [result] = buildExportDays(
      [day("d1", 4)],
      [kitchen("d1", 10, 14), kitchen("d1", 12, 14)],
      [],
    );
    // 2 Stellen, die zweite nur 12–14 → Spalte 1 grau in der ersten Schicht
    expect(result.greyCells).toEqual([{ column: 1, startRow: 0, rowSpan: 1 }]);
  });

  it("lists the assigned helpers of capacity 0 roles without a grid column", () => {
    const [result] = buildExportDays(
      [day("d1", 4)],
      [
        kitchen("d1", 10, 12),
        {
          dayId: "d1",
          roleId: "erklaerer",
          roleName: "Erklärer",
          capacity: 0,
          targetStartsAt: at(4, 10),
          targetEndsAt: at(4, 18),
        },
      ],
      [
        listed("d1", "erklaerer", "Zoe"),
        listed("d1", "erklaerer", "Max (Gast)"),
        listed("d2", "erklaerer", "Andere"),
        listed("d1", "kueche", "Im Grid, nicht gelistet"),
      ],
    );
    expect(result.columns.map((c) => c.roleId)).toEqual(["kueche"]);
    expect(result.lists).toMatchObject([
      { roleName: "Erklärer", names: ["Max (Gast)", "Zoe"], count: 2 },
    ]);
  });

  it("provides slot ends and the regular shift length for row heights", () => {
    const [result] = buildExportDays(
      [day("d1", 4)],
      [kitchen("d1", 10, 12)],
      [],
    );
    expect(result.timeSlotEnds).toEqual([at(4, 12)]);
    expect(result.regularMinutes).toBe(120);
  });

  it("reports plannable but unbooked cells as empty, merged per column", () => {
    const [result] = buildExportDays(
      [day("d1", 4)],
      [kitchen("d1", 10, 16, 2)],
      [booking("a", 10, 12)],
    );
    // Spalte 0: Block in Zeile 0, danach leer; Spalte 1: komplett leer.
    expect(result.emptyCells).toEqual([
      { column: 0, startRow: 1, rowSpan: 2 },
      { column: 1, startRow: 0, rowSpan: 3 },
    ]);
  });

  it("does not count grey places as empty", () => {
    const [result] = buildExportDays(
      [day("d1", 4)],
      [kitchen("d1", 10, 14), kitchen("d1", 12, 14)],
      [],
    );
    expect(result.emptyCells).not.toContainEqual(
      expect.objectContaining({ column: 1, startRow: 0 }),
    );
  });
});

describe("buildExportDays confirmation state (#1032)", () => {
  it("merges adjacent blocks only with the same state", () => {
    const [result] = buildExportDays(
      [day("d1", 4)],
      [kitchen("d1", 10, 14)],
      [booking("a", 10, 12), booking("a", 12, 14, { unconfirmed: true })],
    );
    expect(result.blocks.map((block) => block.unconfirmed ?? false)).toEqual([
      false,
      true,
    ]);
  });

  it("lists the helpers of roles without shift planning with their state", () => {
    const [result] = buildExportDays(
      [day("d1", 4)],
      [{ ...kitchen("d1", 10, 18, 0), roleId: "aufbau", roleName: "Aufbau" }],
      [{ ...listed("d1", "aufbau", "Kim"), unconfirmed: true }],
    );
    expect(result.lists[0].helpers).toEqual([
      { helperId: "Kim", name: "Kim", unconfirmed: true },
    ]);
  });
});
