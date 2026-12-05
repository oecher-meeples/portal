import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const findActionActor = vi.fn();
vi.mock("@/lib/auth/action-guards", () => ({ findActionActor }));
const getBoardGameTitleForEdit = vi.fn();
vi.mock("@/lib/ludothek/board-games", () => ({ getBoardGameTitleForEdit }));

const { copyBoardGameTitleWithoutBgg } =
  await import("./board-game-title-copy");

const SOURCE = {
  id: "game-1",
  title: "Loot Letter",
  slug: "loot-letter",
  bggId: 123,
  loanCount: 9,
  imageUrl: "https://example.org/a.jpg",
  contributors: [
    { boardGameId: "game-1", contributorId: "c1", role: "AUTHOR" },
  ],
  tags: [{ boardGameId: "game-1", tagId: "t1" }],
  alternateNames: [{ id: "n1", name: "Munchkin", note: null }],
};

beforeEach(() => {
  findActionActor.mockResolvedValue({ user: { id: "u1" } });
  getBoardGameTitleForEdit.mockResolvedValue({ title: "Loot Letter (Kopie)" });
  prismaMock.$transaction.mockImplementation((arg) =>
    (arg as unknown as (tx: typeof prismaMock) => Promise<never>)(prismaMock),
  );
  prismaMock.boardGame.findUnique.mockResolvedValue(SOURCE as never);
  prismaMock.boardGame.findFirst.mockResolvedValue(null);
  prismaMock.boardGame.create.mockResolvedValue({ id: "game-2" } as never);
});

describe("copyBoardGameTitleWithoutBgg (#1069)", () => {
  it("copies the master data without BGG id, loans or copies", async () => {
    const result = await copyBoardGameTitleWithoutBgg("game-1");

    expect(result).toMatchObject({
      success: true,
      game: { boardGameId: "game-2" },
    });
    const { data } = prismaMock.boardGame.create.mock.calls[0][0];
    expect(data).toMatchObject({
      title: "Loot Letter (Kopie)",
      slug: "loot-letter-kopie",
      imageUrl: SOURCE.imageUrl,
      contributors: { create: [{ contributorId: "c1", role: "AUTHOR" }] },
      tags: { create: [{ tagId: "t1" }] },
      alternateNames: { create: [{ name: "Munchkin", note: null }] },
    });
    expect(data).not.toHaveProperty("bggId");
    expect(data).not.toHaveProperty("loanCount");
    expect(data).not.toHaveProperty("eans");
    expect(prismaMock.boardGame.update).not.toHaveBeenCalled();
  });

  it("refuses without games:manage", async () => {
    findActionActor.mockResolvedValue(null);

    expect(await copyBoardGameTitleWithoutBgg("game-1")).toEqual({
      error: "Keine Berechtigung.",
    });
    expect(prismaMock.boardGame.create).not.toHaveBeenCalled();
  });
});
