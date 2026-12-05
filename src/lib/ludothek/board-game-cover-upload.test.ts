import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockPermissionKeys, prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/auth/server", () => ({
  getCurrentUser: vi.fn().mockResolvedValue({ id: "user-1" }),
}));
vi.mock("@/lib/auth/action-guards", async () =>
  (await import("@/lib/__mocks__/action-guards")).currentUserGuards(),
);
const tokenMock = vi.fn();
vi.mock("@/lib/utils/blob-upload-token", () => ({
  createBlobUploadToken: (...args: unknown[]) => tokenMock(...args),
}));
const releaseMock = vi.fn();
vi.mock("@/lib/ludothek/board-game-covers", () => ({
  releaseBoardGameCovers: (...args: unknown[]) => releaseMock(...args),
}));

const { getBoardGameCoverUploadToken, discardBoardGameCover } =
  await import("./board-game-cover-upload");

beforeEach(() => vi.clearAllMocks());

describe("Eigenes Cover (#1070)", () => {
  it("refuses upload and discard without games:manage", async () => {
    mockPermissionKeys([]);

    await expect(
      getBoardGameCoverUploadToken("a.jpg", "image/jpeg"),
    ).rejects.toThrow();
    await expect(discardBoardGameCover("x")).rejects.toThrow();
    expect(tokenMock).not.toHaveBeenCalled();
    expect(releaseMock).not.toHaveBeenCalled();
  });

  it("grants an image upload below the cover prefix only", async () => {
    mockPermissionKeys(["games:manage"]);

    await getBoardGameCoverUploadToken("../legal/satzung.png", "image/png");

    expect(tokenMock).toHaveBeenCalledWith(
      expect.objectContaining({
        pathname: "board-game-covers/satzung.png",
        allowedContentTypes: ["image/jpeg", "image/png", "image/webp"],
        addRandomSuffix: true,
      }),
    );
  });

  it("hands a discarded cover to the reference-counting cleanup", async () => {
    mockPermissionKeys(["games:manage"]);

    await discardBoardGameCover("https://files.example/x.jpg");

    expect(releaseMock).toHaveBeenCalledWith(["https://files.example/x.jpg"]);
  });
});
