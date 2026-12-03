import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";
import { defaultBestandExportConfig } from "./bestand-export-config";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const requireGamesManagePermissionMock = vi.fn();
vi.mock("@/lib/auth/action-guards", async () =>
  (await import("@/lib/__mocks__/action-guards")).actionGuardsFrom((...args) =>
    requireGamesManagePermissionMock(...args),
  ),
);

const loadTableMock = vi.fn();
vi.mock("@/lib/ludothek/bestand-export-rows", () => ({
  loadBestandExportTable: (...args: unknown[]) => loadTableMock(...args),
}));

const {
  exportBestandCsv,
  previewBestandExport,
  listBestandExportLocationOptions,
} = await import("./bestand-csv");

const cell = (value: string) => ({ raw: value, text: value });
const table = (count: number) => ({
  columns: ["title", "inventoryNumber"],
  rows: Array.from({ length: count }, (_, i) => [
    cell(`Spiel ${i + 1}`),
    cell(String(i + 1)),
  ]),
});

beforeEach(() => {
  requireGamesManagePermissionMock.mockReset();
  loadTableMock.mockReset();
  requireGamesManagePermissionMock.mockResolvedValue({ id: "user-1" });
});

describe("without games:manage permission", () => {
  it("returns an error and never loads anything", async () => {
    requireGamesManagePermissionMock.mockResolvedValue(null);

    for (const result of [
      await exportBestandCsv(defaultBestandExportConfig()),
      await previewBestandExport(defaultBestandExportConfig()),
      await listBestandExportLocationOptions(),
    ]) {
      expect(result).toEqual({
        error: "Keine Berechtigung für den Bestands-Export.",
      });
    }
    expect(loadTableMock).not.toHaveBeenCalled();
    expect(prismaMock.member.findMany).not.toHaveBeenCalled();
  });
});

describe("exportBestandCsv (#905)", () => {
  it("writes the CSV of the table with a dated file name", async () => {
    loadTableMock.mockResolvedValue(table(2));

    const result = await exportBestandCsv(defaultBestandExportConfig());

    expect(result).toMatchObject({
      success: true,
      count: 2,
      csv: "Spielname;Inventarnummer\r\nSpiel 1;1\r\nSpiel 2;2",
    });
    expect((result as { filename: string }).filename).toMatch(
      /^bestand-export-\d{4}-\d{2}-\d{2}\.csv$/,
    );
  });

  it("never trusts the input: garbage becomes the default configuration", async () => {
    loadTableMock.mockResolvedValue(table(0));

    await exportBestandCsv({ columns: "alle", filters: 7 });

    expect(loadTableMock).toHaveBeenCalledWith(defaultBestandExportConfig());
  });

  it("refuses an export without any column", async () => {
    const result = await exportBestandCsv({ columns: [] });

    expect(result).toEqual({ error: "Wähle mindestens eine Spalte." });
    expect(loadTableMock).not.toHaveBeenCalled();
  });
});

describe("previewBestandExport (#905)", () => {
  it("returns the first five rows, the labels and the total", async () => {
    loadTableMock.mockResolvedValue(table(8));

    const result = await previewBestandExport(defaultBestandExportConfig());

    expect(result).toMatchObject({
      success: true,
      total: 8,
      columns: [
        { key: "title", label: "Spielname", type: "text" },
        { key: "inventoryNumber", label: "Inventarnummer", type: "number" },
      ],
    });
    expect((result as { rows: string[][] }).rows).toHaveLength(5);
    expect((result as { rows: string[][] }).rows[0]).toEqual(["Spiel 1", "1"]);
  });
});

describe("listBestandExportLocationOptions (#905)", () => {
  it("offers people with member name and display name, and unit paths with code", async () => {
    prismaMock.member.findMany.mockResolvedValue([
      {
        id: "m-2",
        firstName: "Tom",
        lastName: "Becker",
        email: null,
        memberNumber: 2,
        meeple: { displayName: "TBecker" },
      },
      {
        id: "m-1",
        firstName: "Jana",
        lastName: "Meier",
        email: null,
        memberNumber: 1,
        meeple: { displayName: "Würfelfee" },
      },
    ] as never);
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { id: "u-1", code: "R-A", label: "Regal A", parentUnitId: null },
      { id: "u-2", code: "R-A-3", label: "Box 3", parentUnitId: "u-1" },
    ] as never);

    const result = await listBestandExportLocationOptions();

    expect(result).toEqual({
      success: true,
      people: [
        { id: "m-1", label: "Jana Meier (Würfelfee)" },
        { id: "m-2", label: "Tom Becker (TBecker)" },
      ],
      units: [
        { id: "u-1", label: "Regal A (R-A)" },
        { id: "u-2", label: "Regal A → Box 3 (R-A-3)" },
      ],
    });
  });
});
