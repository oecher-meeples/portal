import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";
import { formatValueCents } from "./game-copy-acquisition";
import { defaultBestandExportConfig } from "./bestand-export-config";
import type { BestandExportConfig } from "./bestand-export-config";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const buildRowsMock = vi.fn();
vi.mock("@/lib/ludothek/admin-bestand-rows", () => ({
  buildAdminBoardGameRows: (...args: unknown[]) => buildRowsMock(...args),
}));

const { loadBestandExportTable } = await import("./bestand-export-rows");

function adminRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "copy-1",
    boardGameId: "game-1",
    boardGameSlug: "wingspan",
    inventoryNumber: 42,
    title: "Wingspan",
    zustand: "frei",
    locationChain: "bei Anna → Regal 2",
    responsibleName: "Anna Muster",
    valueCents: 4999,
    ...overrides,
  };
}

function copyDetails(overrides: Record<string, unknown> = {}) {
  return {
    id: "copy-1",
    createdAt: new Date("2026-01-01T12:00:00Z"),
    archivedAt: null,
    lastCheckedAt: new Date("2026-10-01T12:00:00Z"),
    _count: { checks: 2 },
    checks: [{ note: "Eine Karte fehlt", result: "INCOMPLETE" }],
    holdings: [],
    ...overrides,
  };
}

const cellTexts = (table: { rows: { text: string }[][] }) =>
  table.rows.map((row) => row.map((cell) => cell.text));

function config(patch: Partial<BestandExportConfig> = {}): BestandExportConfig {
  return { ...defaultBestandExportConfig(), ...patch };
}

beforeEach(() => {
  buildRowsMock.mockReset();
  prismaMock.gameCopy.findMany.mockResolvedValue([]);
});

describe("loadBestandExportTable (#905)", () => {
  it("asks for the database filters and includes deinventarised copies", async () => {
    buildRowsMock.mockResolvedValue([]);

    await loadBestandExportTable(config());

    expect(buildRowsMock).toHaveBeenCalledWith({
      showDeinventarised: true,
      extraWhere: { AND: [{ status: { in: ["ACTIVE", "MAINTENANCE"] } }] },
      nameWithNickname: true,
    });
  });

  it("fills loan columns for an open loan and the last storage date (#899)", async () => {
    buildRowsMock.mockResolvedValue([adminRow()]);
    prismaMock.gameCopy.findMany.mockResolvedValue([
      copyDetails({
        holdings: [
          {
            endedAt: null,
            unitId: null,
            vereinsmitgliedId: "m-1",
            origin: "LOAN",
            startedAt: new Date("2026-11-20T12:00:00Z"),
          },
          {
            endedAt: new Date("2026-11-20T12:00:00Z"),
            unitId: "unit-1",
            vereinsmitgliedId: null,
            origin: "RETURN",
            startedAt: new Date("2026-09-03T12:00:00Z"),
          },
        ],
      }),
    ] as never);

    const table = await loadBestandExportTable(config());

    expect(cellTexts(table)).toEqual([
      [
        "42",
        "Wingspan",
        "01.10.2026",
        "Eine Karte fehlt",
        "bei Anna → Regal 2",
        "Anna Muster",
        "20.11.2026",
        formatValueCents(4999),
        "03.09.2026",
      ],
    ]);
  });

  it("leaves loan columns empty when a person only holds it for passing on", async () => {
    buildRowsMock.mockResolvedValue([
      adminRow({ valueCents: null, inventoryNumber: null }),
    ]);
    prismaMock.gameCopy.findMany.mockResolvedValue([
      copyDetails({
        lastCheckedAt: null,
        checks: [],
        holdings: [
          {
            endedAt: null,
            unitId: null,
            vereinsmitgliedId: "m-1",
            origin: "RETURN",
            startedAt: new Date("2026-11-20T12:00:00Z"),
          },
        ],
      }),
    ] as never);

    const table = await loadBestandExportTable(config());

    expect(cellTexts(table)[0]).toEqual([
      "",
      "Wingspan",
      "",
      "",
      "bei Anna → Regal 2",
      "",
      "",
      "",
      "",
    ]);
  });

  it("returns only the selected columns in the configured order", async () => {
    buildRowsMock.mockResolvedValue([adminRow()]);

    const table = await loadBestandExportTable(
      config({ columns: ["title", "bggId", "inventoryNumber"] }),
    );

    expect(table.columns).toEqual(["title", "bggId", "inventoryNumber"]);
    expect(cellTexts(table)).toEqual([["Wingspan", "", "42"]]);
  });

  it("links the exact copy by inventory number, the title without one", async () => {
    buildRowsMock.mockResolvedValue([
      adminRow(),
      adminRow({ id: "copy-2", inventoryNumber: null }),
    ]);

    const table = await loadBestandExportTable(
      config({ columns: ["portalLink"] }),
    );

    expect(cellTexts(table)).toEqual([
      ["/ludothek/wingspan/inv-42"],
      ["/ludothek/wingspan"],
    ]);
  });

  it("keeps 'ausgeliehen' for both loan states and drops the rest", async () => {
    buildRowsMock.mockResolvedValue([
      adminRow({ id: "a", title: "A", zustand: "ausgeliehen-verfuegbar" }),
      adminRow({
        id: "b",
        title: "B",
        zustand: "ausgeliehen-nicht-verfuegbar",
      }),
      adminRow({ id: "c", title: "C", zustand: "frei" }),
    ]);
    const base = defaultBestandExportConfig();

    const table = await loadBestandExportTable(
      config({
        columns: ["title"],
        filters: { ...base.filters, zustand: ["ausgeliehen"] },
      }),
    );

    expect(cellTexts(table)).toEqual([["A"], ["B"]]);
  });

  it("sorts by the configured columns", async () => {
    buildRowsMock.mockResolvedValue([
      adminRow({ id: "a", title: "A", valueCents: 100 }),
      adminRow({ id: "b", title: "B", valueCents: 300 }),
      adminRow({ id: "c", title: "C", valueCents: null }),
    ]);

    const table = await loadBestandExportTable(
      config({
        columns: ["title", "value"],
        sort: [{ key: "value", dir: "desc" }],
      }),
    );

    expect(cellTexts(table).map((row) => row[0])).toEqual(["B", "A", "C"]);
  });

  describe("location filter", () => {
    const base = defaultBestandExportConfig();
    const rows = [
      adminRow({ id: "copy-1", title: "Im Karton" }),
      adminRow({ id: "copy-2", title: "Woanders" }),
      adminRow({ id: "copy-3", title: "Bei Person" }),
      adminRow({ id: "copy-4", title: "Im Regal der Person" }),
    ];
    const open = (unitId: string | null, memberId: string | null) => ({
      endedAt: null,
      unitId,
      vereinsmitgliedId: memberId,
      origin: "RETURN",
      startedAt: new Date("2026-11-20T12:00:00Z"),
    });
    const details = [
      copyDetails({ id: "copy-1", holdings: [open("u-box", null)] }),
      copyDetails({ id: "copy-2", holdings: [open("u-other", null)] }),
      copyDetails({ id: "copy-3", holdings: [open(null, "m-1")] }),
      copyDetails({ id: "copy-4", holdings: [open("u-kept", null)] }),
    ];

    beforeEach(() => {
      buildRowsMock.mockResolvedValue(rows);
      prismaMock.gameCopy.findMany.mockResolvedValue(details as never);
      prismaMock.storageUnit.findMany.mockResolvedValue([
        {
          id: "u-shelf",
          label: "Regal",
          parentUnitId: null,
          keeperMeepleId: null,
        },
        {
          id: "u-box",
          label: "Karton",
          parentUnitId: "u-shelf",
          keeperMeepleId: null,
        },
        {
          id: "u-other",
          label: "Anderes",
          parentUnitId: null,
          keeperMeepleId: null,
        },
        {
          id: "u-kept",
          label: "Kiste",
          parentUnitId: null,
          keeperMeepleId: "mp-1",
        },
      ] as never);
      prismaMock.meeple.findMany.mockResolvedValue([{ id: "mp-1" }] as never);
    });

    const titlesFor = async (standort: {
      memberIds: string[];
      unitIds: string[];
    }) =>
      cellTexts(
        await loadBestandExportTable(
          config({
            columns: ["title"],
            filters: { ...base.filters, standort },
          }),
        ),
      ).map((row) => row[0]);

    it("finds copies in a unit and in the units inside it", async () => {
      expect(await titlesFor({ memberIds: [], unitIds: ["u-shelf"] })).toEqual([
        "Im Karton",
      ]);
    });

    it("finds copies a person holds or whose shelf the person looks after", async () => {
      expect(await titlesFor({ memberIds: ["m-1"], unitIds: [] })).toEqual([
        "Bei Person",
        "Im Regal der Person",
      ]);
    });

    it("combines person and unit with OR", async () => {
      expect(
        await titlesFor({ memberIds: ["m-1"], unitIds: ["u-other"] }),
      ).toEqual(["Woanders", "Bei Person", "Im Regal der Person"]);
    });
  });

  it("loads the title counters only when a statistic column is selected", async () => {
    buildRowsMock.mockResolvedValue([adminRow()]);
    prismaMock.boardGame.findMany.mockResolvedValue([
      {
        id: "game-1",
        loanCount: 12,
        lastLoanedAt: null,
        loansByWeekday: [0, 3, 0, 0, 0, 0, 5],
        _count: { copies: 2, wantToPlayMarks: 4, explainerGames: 1 },
      },
    ] as never);

    await loadBestandExportTable(config());
    expect(prismaMock.boardGame.findMany).not.toHaveBeenCalled();

    const table = await loadBestandExportTable(
      config({
        columns: [
          "loanCount",
          "loansMonday",
          "loansSaturday",
          "titleCopyCount",
        ],
      }),
    );
    expect(cellTexts(table)).toEqual([["12", "3", "5", "2"]]);
  });
});
