import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";
import {
  defaultKorrekturenExportConfig,
  type KorrekturenExportConfig,
} from "./korrekturen-export-config";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const actorMock = vi.fn();
vi.mock("@/lib/auth/action-guards", () => ({
  findActionActor: (...args: unknown[]) => actorMock(...args),
}));

const buildRowsMock = vi.fn();
vi.mock("@/lib/ludothek/admin-bestand-rows", () => ({
  buildAdminBoardGameRows: (...args: unknown[]) => buildRowsMock(...args),
}));

const { exportKorrekturenCsv, previewKorrekturenExport } =
  await import("./korrekturen-export");

/** Standard: ein Exemplar ohne Lücke in den Standardkriterien. */
function adminRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "copy-1",
    boardGameId: "game-1",
    boardGameSlug: "azul",
    title: "Azul",
    inventoryNumber: 7,
    bggId: 230802,
    eans: ["4002051694104"],
    versionId: "version-1",
    ruleBookLanguages: ["DE"],
    zustand: "frei",
    locationChain: "Regal 2",
    responsibleName: null,
    valueCents: null,
    acquiredOn: null,
    lastCheckedAt: null,
    ...overrides,
  };
}

function config(patch: Partial<KorrekturenExportConfig> = {}) {
  return { ...defaultKorrekturenExportConfig(), ...patch };
}

async function titles(patch: Partial<KorrekturenExportConfig> = {}) {
  const result = await previewKorrekturenExport(
    config({ columns: ["title"], ...patch }),
  );
  return result.success ? result.rows.map((row) => row[0]) : result.error;
}

beforeEach(() => {
  actorMock.mockReset().mockResolvedValue({ user: { id: "u-1" } });
  buildRowsMock.mockReset().mockResolvedValue([]);
  prismaMock.gameCopy.findMany.mockResolvedValue([]);
});

describe("Korrekturen-Export (#1025)", () => {
  it("refuses preview and export without games:manage", async () => {
    actorMock.mockResolvedValue(null);

    expect(await previewKorrekturenExport(config())).toHaveProperty("error");
    expect(await exportKorrekturenCsv(config())).toHaveProperty("error");
    expect(buildRowsMock).not.toHaveBeenCalled();
  });

  it("only asks for copies that are not archived, with status and kind", async () => {
    await previewKorrekturenExport(
      config({ filters: { ...config().filters, art: "erweiterung" } }),
    );

    expect(buildRowsMock).toHaveBeenCalledWith({
      showDeinventarised: true,
      extraWhere: {
        AND: [
          { archivedAt: null },
          { status: { in: ["ACTIVE", "MAINTENANCE"] } },
          { boardGame: { kind: "BOARDGAME_EXPANSION" } },
        ],
      },
      nameWithNickname: true,
    });
  });

  it.each([
    ["bggId", { bggId: null }],
    ["ean", { eans: [] }],
    ["inventoryNumber", { inventoryNumber: null }],
    ["version", { versionId: null }],
    ["language", { ruleBookLanguages: [] }],
    ["location", { zustand: "nicht-erfasst" }],
  ])("lists a copy missing %s by default", async (_, gap) => {
    buildRowsMock.mockResolvedValue([
      adminRow({ id: "ok", title: "Vollständig" }),
      adminRow({ id: "gap", title: "Lücke", ...gap }),
    ]);

    expect(await titles()).toEqual(["Lücke"]);
  });

  it("counts value, date and check only when selected; 0 € is a value", async () => {
    buildRowsMock.mockResolvedValue([
      adminRow({ id: "a", title: "Ohne Wert" }),
      adminRow({
        id: "b",
        title: "Gratis",
        valueCents: 0,
        acquiredOn: "2026-01-01",
        lastCheckedAt: "01.01.2026",
      }),
    ]);

    expect(await titles()).toEqual([]);
    expect(await titles({ criteria: ["value"] })).toEqual(["Ohne Wert"]);
    expect(await titles({ criteria: ["acquiredOn"] })).toEqual(["Ohne Wert"]);
    expect(await titles({ criteria: ["neverChecked"] })).toEqual(["Ohne Wert"]);
  });

  it("combines gaps with OR and counts each one, selected or not", async () => {
    buildRowsMock.mockResolvedValue([
      adminRow({ id: "a", title: "A", eans: [] }),
      adminRow({ id: "b", title: "B", versionId: null }),
      adminRow({ id: "c", title: "C", boardGameId: "game-3" }),
    ]);

    const result = await previewKorrekturenExport(
      config({ columns: ["title"], criteria: ["ean", "version"] }),
    );

    expect(result).toMatchObject({
      rows: [["A"], ["B"]],
      total: 2,
      titleCount: 1,
      counts: { ean: 1, version: 1, value: 3, bggId: 0 },
    });
  });

  it("applies the Zustand filter before listing and counting", async () => {
    buildRowsMock.mockResolvedValue([
      adminRow({ id: "a", title: "A", eans: [] }),
      adminRow({ id: "b", title: "B", eans: [], zustand: "wartung" }),
    ]);

    const result = await previewKorrekturenExport(
      config({
        columns: ["title"],
        filters: { ...config().filters, zustand: ["frei"] },
      }),
    );

    expect(result).toMatchObject({ rows: [["A"]], counts: { ean: 1 } });
  });

  describe("sorting", () => {
    beforeEach(() => {
      const row = (
        id: string,
        title: string,
        inventoryNumber: number,
        responsibleName: string | null,
      ) => adminRow({ id, title, inventoryNumber, responsibleName, eans: [] });
      buildRowsMock.mockResolvedValue([
        row("a", "Catan", 3, "Zoe"),
        row("b", "Azul", 9, null),
        row("c", "Azul", 1, "Zoe"),
        row("d", "Dixit", 2, "Anna"),
      ]);
    });

    const numbers = async (patch: Partial<KorrekturenExportConfig>) => {
      const result = await previewKorrekturenExport(
        config({ columns: ["inventoryNumber"], ...patch }),
      );
      return result.success ? result.rows.map((row) => row[0]) : result.error;
    };

    it("sorts by title, then inventory number, by default", async () => {
      expect(await numbers({})).toEqual(["1", "9", "3", "2"]);
    });

    it("sorts by a column that is not exported, empty last, title as tie-breaker", async () => {
      expect(await numbers({ sortBy: "responsible" })).toEqual([
        "2",
        "1",
        "3",
        "9",
      ]);
    });

    it("puts header sorts before the sort field", async () => {
      expect(
        await numbers({ sort: [{ key: "inventoryNumber", dir: "desc" }] }),
      ).toEqual(["9", "3", "2", "1"]);
    });
  });

  it("writes headers and empty cells for gaps", async () => {
    buildRowsMock.mockResolvedValue([adminRow({ eans: [], versionId: null })]);

    const result = await exportKorrekturenCsv(
      config({ columns: ["inventoryNumber", "eans", "edition"] }),
    );

    expect(result).toMatchObject({
      csv: "Inventarnummer;EAN;Edition/Version\r\n7;;",
      count: 1,
    });
  });

  it("writes the edition label of the copy", async () => {
    buildRowsMock.mockResolvedValue([adminRow({ eans: [] })]);
    prismaMock.gameCopy.findMany.mockResolvedValue([
      {
        id: "copy-1",
        lastCheckedAt: null,
        holdings: [],
        version: {
          id: "version-1",
          name: "Erstauflage",
          yearPublished: 2017,
          languages: ["German"],
          publishers: [],
        },
      },
    ] as never);

    const result = await exportKorrekturenCsv(config({ columns: ["edition"] }));

    expect(result.success && result.csv.split("\r\n")[1]).toContain("2017");
  });

  it("refuses an export without gap or column", async () => {
    expect(await exportKorrekturenCsv(config({ criteria: [] }))).toHaveProperty(
      "error",
    );
    expect(await exportKorrekturenCsv(config({ columns: [] }))).toHaveProperty(
      "error",
    );
  });
});
