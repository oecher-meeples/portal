import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockPermissionKeys, prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
const rehostMock = vi.fn();
vi.mock("@/lib/utils/rehost-image", () => ({
  rehostRemoteImage: (...args: unknown[]) => rehostMock(...args),
}));
const deleteBlobsMock = vi.fn();
vi.mock("@/lib/utils/blob-delete", () => ({
  deleteBlobs: (...args: unknown[]) => deleteBlobsMock(...args),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/server", () => ({
  getCurrentUser: vi.fn().mockResolvedValue({ id: "user-1" }),
}));
vi.mock("@/lib/auth/action-guards", async () =>
  (await import("@/lib/__mocks__/action-guards")).currentUserGuards(),
);

const { rehostBoardGameCover, releaseBoardGameCovers } =
  await import("./board-game-covers");
const { rehostBoardGameCoverBatch } =
  await import("./board-game-cover-backfill");

const FOREIGN = "https://cf.geekdo-images.com/x/pic1.jpg";
const STORE = "https://files.example/meeples";
const OWN = `${STORE}/board-game-covers/pic1-aaaaaaaaaaa.jpg`;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("S3_ENDPOINT", "https://files.example");
  vi.stubEnv("S3_PUBLIC_ENDPOINT", "");
  vi.stubEnv("S3_BUCKET", "meeples");
  prismaMock.boardGame.findUnique.mockResolvedValue({
    imageUrl: FOREIGN,
  } as never);
  prismaMock.boardGame.updateMany.mockResolvedValue({ count: 1 });
  rehostMock.mockResolvedValue("board-game-covers/pic1-aaaaaaaaaaa.jpg");
});

afterEach(() => vi.unstubAllEnvs());

describe("rehostBoardGameCover (#1061)", () => {
  it("stores a foreign cover and points the title at our copy", async () => {
    expect(await rehostBoardGameCover("game-1")).toBe("stored");

    expect(rehostMock).toHaveBeenCalledWith(FOREIGN, "board-game-covers/pic1");
    expect(prismaMock.boardGame.updateMany).toHaveBeenCalledWith({
      where: { id: "game-1", imageUrl: FOREIGN },
      data: { imageUrl: OWN },
    });
  });

  it("keeps the foreign URL when the download fails", async () => {
    rehostMock.mockResolvedValue(null);

    expect(await rehostBoardGameCover("game-1")).toBe("failed");
    expect(prismaMock.boardGame.updateMany).not.toHaveBeenCalled();
  });

  it.each([null, OWN, "/demo/cover.jpg"])("leaves %s alone", async (url) => {
    prismaMock.boardGame.findUnique.mockResolvedValue({
      imageUrl: url,
    } as never);

    expect(await rehostBoardGameCover("game-1")).toBe("skipped");
    expect(rehostMock).not.toHaveBeenCalled();
  });

  it("drops the upload when the cover changed meanwhile", async () => {
    prismaMock.boardGame.updateMany.mockResolvedValue({ count: 0 });

    expect(await rehostBoardGameCover("game-1")).toBe("skipped");
    expect(deleteBlobsMock).toHaveBeenCalledWith([
      "board-game-covers/pic1-aaaaaaaaaaa.jpg",
    ]);
  });

  it("never throws", async () => {
    prismaMock.boardGame.findUnique.mockRejectedValue(new Error("db"));

    expect(await rehostBoardGameCover("game-1")).toBe("failed");
  });
});

describe("releaseBoardGameCovers", () => {
  it("deletes an own cover nobody uses any more", async () => {
    prismaMock.boardGame.count.mockResolvedValue(0);

    await releaseBoardGameCovers([OWN, OWN, null, FOREIGN]);

    expect(deleteBlobsMock).toHaveBeenCalledTimes(1);
    expect(deleteBlobsMock).toHaveBeenCalledWith([OWN]);
  });

  it("keeps a cover another title still shows", async () => {
    prismaMock.boardGame.count.mockResolvedValue(1);

    await releaseBoardGameCovers([OWN]);

    expect(deleteBlobsMock).not.toHaveBeenCalled();
  });

  it("never touches other objects in the bucket", async () => {
    await releaseBoardGameCovers([`${STORE}/legal/satzung.pdf`]);

    expect(prismaMock.boardGame.count).not.toHaveBeenCalled();
    expect(deleteBlobsMock).not.toHaveBeenCalled();
  });

  it("swallows storage errors", async () => {
    prismaMock.boardGame.count.mockResolvedValue(0);
    deleteBlobsMock.mockRejectedValueOnce(new Error("s3"));

    await expect(releaseBoardGameCovers([OWN])).resolves.toBeUndefined();
  });
});

describe("rehostBoardGameCoverBatch", () => {
  it("requires games:manage", async () => {
    mockPermissionKeys([]);

    expect(await rehostBoardGameCoverBatch(null)).toEqual({
      error: "Keine Berechtigung.",
    });
    expect(prismaMock.boardGame.findMany).not.toHaveBeenCalled();
  });

  it("hands out a cursor while full batches remain", async () => {
    mockPermissionKeys(["games:manage"]);
    prismaMock.boardGame.findMany.mockResolvedValue(
      Array.from({ length: 10 }, (_, i) => ({ id: `game-${i}` })) as never,
    );

    expect(await rehostBoardGameCoverBatch(null)).toEqual({
      success: true,
      stored: 10,
      failed: 0,
      nextCursor: "game-9",
    });
  });

  it("ends with the last batch and continues after the cursor", async () => {
    mockPermissionKeys(["games:manage"]);
    prismaMock.boardGame.findMany.mockResolvedValue([{ id: "z" }] as never);
    rehostMock.mockResolvedValue(null);

    expect(await rehostBoardGameCoverBatch("game-9")).toEqual({
      success: true,
      stored: 0,
      failed: 1,
      nextCursor: null,
    });
    expect(prismaMock.boardGame.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: { gt: "game-9" } }),
      }),
    );
  });
});
