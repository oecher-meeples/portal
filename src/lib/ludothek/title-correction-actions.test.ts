import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const denied = vi.fn();
vi.mock("@/lib/auth/action-guards", () => ({
  actionPermissionDenied: denied,
}));
const findTitleConflicts = vi.fn();
vi.mock("@/lib/ludothek/title-conflicts", () => ({ findTitleConflicts }));

const { changeTitleEans, saveTitleBggId, resolveCopyForEanScan } =
  await import("./title-correction-actions");

const EAN = "4002051694104";
const OTHER_EAN = "4005556267262";

beforeEach(() => {
  denied.mockResolvedValue(null);
  findTitleConflicts.mockResolvedValue([]);
  prismaMock.$transaction.mockImplementation((arg) =>
    typeof arg === "function" ? arg(prismaMock) : Promise.all(arg as never),
  );
  prismaMock.boardGameEan.findMany.mockResolvedValue([]);
  prismaMock.boardGameEan.findFirst.mockResolvedValue(null);
  prismaMock.boardGame.findUnique.mockResolvedValue({ slug: "azul" } as never);
});

describe("Berechtigung", () => {
  it.each([
    ["changeTitleEans", () => changeTitleEans("t", { add: [EAN] })],
    ["saveTitleBggId", () => saveTitleBggId("t", "1")],
    ["resolveCopyForEanScan", () => resolveCopyForEanScan("inv-1")],
  ])("%s lehnt ohne games:manage ab", async (_, run) => {
    denied.mockResolvedValue({ error: "Keine Berechtigung." });

    expect(await run()).toEqual({ error: "Keine Berechtigung." });
    expect(prismaMock.boardGame.update).not.toHaveBeenCalled();
    expect(prismaMock.boardGameEan.createMany).not.toHaveBeenCalled();
  });
});

describe("changeTitleEans (#1011)", () => {
  it("fügt eine freie EAN hinzu und entfernt gewünschte", async () => {
    const result = await changeTitleEans("t", {
      add: [EAN],
      remove: [OTHER_EAN],
    });

    expect(result).toMatchObject({ success: true, added: [EAN] });
    expect(prismaMock.boardGameEan.deleteMany).toHaveBeenCalledWith({
      where: { boardGameId: "t", ean: { in: [OTHER_EAN] } },
    });
    expect(prismaMock.boardGameEan.createMany).toHaveBeenCalledWith({
      data: [{ boardGameId: "t", ean: EAN }],
      skipDuplicates: true,
    });
  });

  it("meldet eine schon vorhandene EAN, ohne sie neu anzulegen", async () => {
    prismaMock.boardGameEan.findMany.mockResolvedValue([{ ean: EAN }] as never);

    const result = await changeTitleEans("t", { add: [EAN] });

    expect(result).toMatchObject({ added: [], alreadyPresent: [EAN] });
    expect(prismaMock.boardGameEan.createMany).not.toHaveBeenCalled();
  });

  it("speichert eine vergebene EAN nicht und liefert die Kollision", async () => {
    const conflict = { field: "ean", value: EAN };
    findTitleConflicts.mockResolvedValue([conflict]);

    const result = await changeTitleEans("t", { add: [EAN] });

    expect(result).toMatchObject({ added: [], conflicts: [conflict] });
    expect(prismaMock.boardGameEan.createMany).not.toHaveBeenCalled();
  });

  it("lehnt eine EAN mit falscher Prüfziffer ab", async () => {
    const result = await changeTitleEans("t", { add: ["4002051694105"] });

    expect(result).toMatchObject({
      error: expect.stringContaining("ungültig"),
    });
  });
});

describe("saveTitleBggId (#1011)", () => {
  it.each([
    ["342942", 342942],
    ["  ", null],
  ])("speichert „%s“", async (raw, bggId) => {
    await saveTitleBggId("t", raw);

    expect(prismaMock.boardGame.update).toHaveBeenCalledWith({
      where: { id: "t" },
      data: { bggId },
    });
  });

  it("lehnt Unlesbares ab", async () => {
    expect(await saveTitleBggId("t", "abc")).toMatchObject({
      error: expect.any(String),
    });
    expect(prismaMock.boardGame.update).not.toHaveBeenCalled();
  });

  it("speichert eine vergebene BGG-ID nicht", async () => {
    findTitleConflicts.mockResolvedValue([{ field: "bggId", value: "1" }]);

    const result = await saveTitleBggId("t", "1");

    expect(result).toMatchObject({ conflicts: [{ field: "bggId" }] });
    expect(prismaMock.boardGame.update).not.toHaveBeenCalled();
  });
});

describe("resolveCopyForEanScan (#1011)", () => {
  it("liefert Exemplar und Titel zum QR-Code", async () => {
    prismaMock.gameCopy.findUnique.mockResolvedValue({
      boardGame: { id: "t", title: "Azul" },
    } as never);

    expect(
      await resolveCopyForEanScan("https://short.oecher-meeples.org/id/inv-7"),
    ).toEqual({
      success: true,
      copy: { inventoryNumber: 7, boardGameId: "t", title: "Azul" },
    });
  });

  it.each(["box-0001", EAN])("lehnt %s ab", async (raw) => {
    expect(await resolveCopyForEanScan(raw)).toMatchObject({
      error: expect.any(String),
    });
  });

  it("meldet eine unbekannte Inventarnummer", async () => {
    prismaMock.gameCopy.findUnique.mockResolvedValue(null);

    expect(await resolveCopyForEanScan("inv-99")).toEqual({
      error: "Kein Exemplar mit Inventarnummer 99.",
    });
  });
});
