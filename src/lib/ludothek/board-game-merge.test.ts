import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
const revalidatePathMock = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: revalidatePathMock }));

const deniedMock = vi.fn();
vi.mock("@/lib/auth/action-guards", () => ({
  actionPermissionDenied: deniedMock,
}));

const moveMock = vi.fn();
const countMock = vi.fn();
vi.mock("@/lib/ludothek/board-game-merge-relations", () => ({
  moveTitleReferences: moveMock,
  countTitleReferences: countMock,
}));

const keepNamesMock = vi.fn();
vi.mock("@/lib/ludothek/keep-alternate-names", () => ({
  keepAsAlternateNames: keepNamesMock,
}));

const { mergeBoardGames, previewBoardGameMerge } =
  await import("./board-game-merge");

const UPDATED = new Date("2026-11-01T10:00:00Z");

/** Titel Z: Exemplar mit Inventarnummer, keine BGG-ID, 2 Ausleihen.
 * Titel Q: kein solches Exemplar, BGG-ID 123, 3 Ausleihen. */
function titleRow(id: "z" | "q", overrides: Record<string, unknown> = {}) {
  return {
    id,
    slug: id === "z" ? "carcassonne" : "carcassonne-2",
    title: "Carcassonne",
    secondaryTitle: null,
    bggId: id === "q" ? 123 : null,
    kind: "BOARDGAME",
    minPlayers: null,
    maxPlayers: null,
    playTimeMinutes: null,
    weight: null,
    averageRating: null,
    imageUrl: null,
    description: null,
    explainerVideoUrl: null,
    languageDependence: null,
    yearPublished: null,
    notes: null,
    traits: [],
    explainerWanted: false,
    loanCount: id === "z" ? 2 : 3,
    lastLoanedAt: null,
    loansByWeekday: [0, 0, 0, 0, 0, 0, 0],
    updatedAt: UPDATED,
    copies: id === "z" ? [{ inventoryNumber: 3 }] : [{ inventoryNumber: null }],
    ...overrides,
  };
}

const VERSION = `q@${UPDATED.toISOString()}|z@${UPDATED.toISOString()}`;

function mockTitles(
  z: Record<string, unknown> = {},
  q: Record<string, unknown> = {},
) {
  prismaMock.boardGame.findUnique.mockImplementation((({
    where,
  }: {
    where: { id: string };
  }) =>
    Promise.resolve(
      where.id === "z"
        ? titleRow("z", z)
        : where.id === "q"
          ? titleRow("q", q)
          : null,
    )) as never);
}

beforeEach(() => {
  deniedMock.mockResolvedValue(null);
  moveMock.mockResolvedValue([]);
  countMock.mockResolvedValue({
    moves: { copies: 1 },
    droppedPrivateInventoryNumbers: [12],
  });
  prismaMock.$transaction.mockImplementation((arg) =>
    typeof arg === "function" ? arg(prismaMock) : Promise.all(arg as never),
  );
  mockTitles();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("mergeBoardGames (#891)", () => {
  it("keeps the title with the inventoried copy, takes over the BGG-ID and sums the loans", async () => {
    // Geöffnet wird Q, trotzdem bleibt Z (Inventarnummer).
    const result = await mergeBoardGames("q", "z", {}, VERSION);

    expect(result).toEqual({
      success: true,
      value: { survivorSlug: "carcassonne", droppedSlug: "carcassonne-2" },
    });
    expect(moveMock).toHaveBeenCalledWith(prismaMock, {
      survivorId: "z",
      droppedId: "q",
    });
    expect(prismaMock.boardGame.update).toHaveBeenNthCalledWith(1, {
      where: { id: "q" },
      data: { bggId: null },
    });
    expect(prismaMock.boardGame.update).toHaveBeenNthCalledWith(2, {
      where: { id: "z" },
      data: expect.objectContaining({ bggId: 123, loanCount: 5 }),
    });
    expect(prismaMock.boardGame.delete).toHaveBeenCalledWith({
      where: { id: "q" },
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/ludothek/carcassonne");
  });

  it("keeps the other title's differing name as an alternate name", async () => {
    mockTitles({}, { title: "Carcassonne (DE)" });

    await mergeBoardGames("z", "q", { title: "survivor" }, VERSION);

    expect(keepNamesMock).toHaveBeenCalledWith(
      prismaMock,
      "z",
      ["Carcassonne (DE)"],
      ["Carcassonne", null],
    );
  });

  it("refuses an undecided field conflict and changes nothing", async () => {
    mockTitles({ bggId: 1 }, { bggId: 2 });

    expect(await mergeBoardGames("z", "q", {}, VERSION)).toEqual({
      error: "Bitte noch entscheiden: BGG-ID.",
    });
    expect(moveMock).not.toHaveBeenCalled();
    expect(prismaMock.boardGame.delete).not.toHaveBeenCalled();
  });

  it("refuses when a title changed since the preview", async () => {
    expect(await mergeBoardGames("z", "q", {}, "veraltet")).toEqual({
      error: expect.stringContaining("inzwischen geändert"),
    });
    expect(moveMock).not.toHaveBeenCalled();
  });

  it("refuses the same title twice", async () => {
    expect(await mergeBoardGames("z", "z", {}, VERSION)).toEqual({
      error: "Ein Titel kann nicht mit sich selbst zusammengeführt werden.",
    });
    expect(moveMock).not.toHaveBeenCalled();
    expect(prismaMock.boardGame.delete).not.toHaveBeenCalled();
  });

  it("requires games:manage", async () => {
    deniedMock.mockResolvedValue({ error: "Keine Berechtigung." });

    expect(await mergeBoardGames("z", "q", {}, VERSION)).toEqual({
      error: "Keine Berechtigung.",
    });
    expect(deniedMock).toHaveBeenCalledWith("games:manage");
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("runs in one transaction and reports a failure without revalidating", async () => {
    moveMock.mockRejectedValue(new Error("unique violation"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await mergeBoardGames("z", "q", {}, VERSION)).toEqual({
      error: "Unbekannter Fehler.",
    });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(prismaMock.boardGame.delete).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});

describe("previewBoardGameMerge (#891)", () => {
  it("names survivor, conflicts, auto-filled fields and what moves", async () => {
    mockTitles({ weight: 2 }, { weight: 3, imageUrl: "q.jpg" });

    const result = await previewBoardGameMerge("q", "z");

    expect(result).toMatchObject({
      success: true,
      value: {
        survivor: { id: "z", inventoryNumbers: [3] },
        dropped: { id: "q", inventoryNumbers: [] },
        autoFilled: ["bggId", "imageUrl"],
        conflicts: [{ field: "weight", survivor: 2, dropped: 3 }],
        moves: { copies: 1 },
        droppedPrivateInventoryNumbers: [12],
        version: VERSION,
      },
    });
    expect(prismaMock.boardGame.update).not.toHaveBeenCalled();
  });

  it("requires games:manage", async () => {
    deniedMock.mockResolvedValue({ error: "Keine Berechtigung." });

    expect(await previewBoardGameMerge("z", "q")).toEqual({
      error: "Keine Berechtigung.",
    });
  });
});

describe("listMergeTitleOptions (#892)", () => {
  it("lists every other title with its secondary title and slug", async () => {
    const { listMergeTitleOptions } = await import("./board-game-merge");
    prismaMock.boardGame.findMany.mockResolvedValue([
      {
        id: "q",
        title: "Carcassonne",
        secondaryTitle: "Die Burg",
        slug: "carcassonne-2",
      },
    ] as never);

    expect(await listMergeTitleOptions("z")).toEqual({
      success: true,
      options: [{ id: "q", label: "Carcassonne / Die Burg (carcassonne-2)" }],
    });
    expect(prismaMock.boardGame.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { not: "z" } } }),
    );
  });

  it("requires games:manage", async () => {
    const { listMergeTitleOptions } = await import("./board-game-merge");
    deniedMock.mockResolvedValue({ error: "Keine Berechtigung." });

    expect(await listMergeTitleOptions("z")).toEqual({
      error: "Keine Berechtigung.",
    });
  });
});
