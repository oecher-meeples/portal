import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockPermissionKeys, prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/server", () => ({
  getCurrentUser: vi.fn().mockResolvedValue({ id: "user-1" }),
}));
vi.mock("@/lib/auth/action-guards", async () =>
  (await import("@/lib/__mocks__/action-guards")).currentUserGuards(),
);

const expansionsMock = vi.fn();
const gameMock = vi.fn();
vi.mock("@/lib/bgg/client", async () => ({
  ...(await vi.importActual<object>("@/lib/bgg/client")),
  fetchBggExpansions: (...args: unknown[]) => expansionsMock(...args),
  fetchBggGame: (...args: unknown[]) => gameMock(...args),
}));
vi.mock("@/lib/ludothek/board-games-bgg-import", () => ({
  translateBggGameData: async (data: unknown) => ({ data }),
}));
vi.mock("@/lib/ludothek/board-game-versions", () => ({
  bggDataToTitleInput: (bggId: number) => ({ bggId, title: "Neu" }),
}));
const createTitleMock = vi.fn();
vi.mock("@/lib/ludothek/board-game-title-lookup", () => ({
  findOrCreateBoardGameTitle: (...args: unknown[]) => createTitleMock(...args),
}));
const rehostMock = vi.fn();
vi.mock("@/lib/ludothek/board-game-covers", () => ({
  rehostBoardGameCover: (...args: unknown[]) => rehostMock(...args),
}));

const { BggApiError } = await import("@/lib/bgg/client");
const { loadCopyExpansionOptions, setCopyExpansion } =
  await import("./copy-expansions");

const KNOWN = { id: "exp-1", title: "Küste", bggId: 11 };

function mockCopy(kind = "BOARDGAME") {
  prismaMock.gameCopy.findUnique.mockResolvedValue({
    boardGameId: "base",
    boardGame: {
      slug: "basis",
      bggId: 1,
      kind,
      baseGameCollections: [],
    },
    includedExpansions: [{ boardGame: KNOWN }],
  } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  mockPermissionKeys(["games:manage"]);
  mockCopy();
  prismaMock.$transaction.mockImplementation((arg) =>
    typeof arg === "function" ? arg(prismaMock) : Promise.all(arg as never),
  );
  prismaMock.boardGame.findMany.mockResolvedValue([KNOWN] as never);
  expansionsMock.mockResolvedValue([
    { bggId: 11, name: "Coast" },
    { bggId: 12, name: "Desert" },
  ]);
});

describe("Enthaltene Erweiterungen (#1068)", () => {
  it("requires games:manage", async () => {
    mockPermissionKeys([]);

    expect(await loadCopyExpansionOptions("copy")).toEqual({
      error: "Keine Berechtigung.",
    });
    expect(
      await setCopyExpansion("copy", { expansionId: "x", bggId: null }, true),
    ).toEqual({ error: "Keine Berechtigung." });
    expect(prismaMock.gameCopyExpansion.upsert).not.toHaveBeenCalled();
  });

  it("offers everything BGG knows, using portal titles where present", async () => {
    expect(await loadCopyExpansionOptions("copy")).toEqual({
      success: true,
      bggError: null,
      options: [
        { expansionId: null, bggId: 12, title: "Desert", included: false },
        { expansionId: "exp-1", bggId: 11, title: "Küste", included: true },
      ],
    });
  });

  it("keeps the known ones when BGG is unreachable", async () => {
    expansionsMock.mockRejectedValue(new BggApiError("down"));

    const result = await loadCopyExpansionOptions("copy");

    expect(result.bggError).toMatch(/nicht erreichbar/);
    expect(result.options).toHaveLength(1);
  });

  it("creates a missing expansion title and links it", async () => {
    prismaMock.boardGame.findUnique.mockResolvedValue(null);
    gameMock.mockResolvedValue({});
    createTitleMock.mockResolvedValue({ id: "exp-2", slug: "desert" });

    expect(
      await setCopyExpansion("copy", { expansionId: null, bggId: 12 }, true),
    ).toEqual({ success: true });

    expect(createTitleMock).toHaveBeenCalledWith(
      expect.objectContaining({ bggId: 12, kind: "BOARDGAME_EXPANSION" }),
    );
    expect(rehostMock).toHaveBeenCalledWith("exp-2");
    expect(prismaMock.gameCollection.upsert).toHaveBeenCalled();
    expect(prismaMock.gameCopyExpansion.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: { gameCopyId: "copy", boardGameId: "exp-2" },
      }),
    );
  });

  it("switches an expansion off without touching the title", async () => {
    await setCopyExpansion("copy", { expansionId: "exp-1", bggId: 11 }, false);

    expect(prismaMock.gameCopyExpansion.deleteMany).toHaveBeenCalledWith({
      where: { gameCopyId: "copy", boardGameId: "exp-1" },
    });
    expect(prismaMock.boardGame.delete).not.toHaveBeenCalled();
  });

  it("refuses expansions as container", async () => {
    mockCopy("BOARDGAME_EXPANSION");

    const result = await setCopyExpansion(
      "copy",
      { expansionId: "exp-1", bggId: 11 },
      true,
    );

    expect(result.error).toMatch(/Nur Basisspiele/);
  });
});
