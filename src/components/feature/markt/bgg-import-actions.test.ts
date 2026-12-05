import { beforeEach, describe, expect, it, vi } from "vitest";

const requireMeepleMock = vi.fn();
vi.mock("@/lib/members/meeples", async () => {
  const actual = await vi.importActual<typeof import("@/lib/members/meeples")>(
    "@/lib/members/meeples",
  );
  return { ...actual, requireMeeple: requireMeepleMock };
});
vi.mock("@/lib/auth/server", () => ({ getCurrentUser: vi.fn() }));

const fetchBggCollectionMock = vi.fn();
vi.mock("@/lib/bgg/collection", async () => {
  const actual = await vi.importActual<typeof import("@/lib/bgg/collection")>(
    "@/lib/bgg/collection",
  );
  return { ...actual, fetchBggCollection: fetchBggCollectionMock };
});

const putMock = vi.fn();
vi.mock("@/lib/utils/s3", () => ({
  putBlob: (...args: unknown[]) => putMock(...args),
}));

const downloadMock = vi.fn();
vi.mock("@/lib/utils/remote-image", () => ({
  downloadRemoteImage: (...args: unknown[]) => downloadMock(...args),
}));

const createMarketListingMock = vi.fn();
vi.mock("@/components/feature/markt/actions", () => ({
  createMarketListing: (...args: unknown[]) => createMarketListingMock(...args),
}));

const boardGameFindUniqueMock = vi.fn();
vi.mock("@/lib/utils/prisma", () => ({
  prisma: {
    boardGame: {
      findUnique: (...args: unknown[]) => boardGameFindUniqueMock(...args),
    },
  },
}));

const { fetchOwnBggForTradeEntries, createMarketListingFromBgg } =
  await import("./bgg-import-actions");

const MEEPLE = { id: "meeple-1", bggUsername: "some-user" };

beforeEach(() => {
  requireMeepleMock.mockReset();
  requireMeepleMock.mockResolvedValue(MEEPLE);
  fetchBggCollectionMock.mockReset();
  putMock.mockReset();
  createMarketListingMock.mockReset();
  createMarketListingMock.mockResolvedValue({ success: true, id: "listing-1" });
  boardGameFindUniqueMock.mockReset();
  boardGameFindUniqueMock.mockResolvedValue(null);
  downloadMock.mockReset();
  downloadMock.mockResolvedValue({
    bytes: Buffer.from("x"),
    contentType: "image/jpeg",
    extension: "jpg",
  });
});

describe("fetchOwnBggForTradeEntries", () => {
  it("requires a saved bggUsername", async () => {
    requireMeepleMock.mockResolvedValue({ id: "meeple-1", bggUsername: null });

    const result = await fetchOwnBggForTradeEntries();

    expect(result).toEqual({
      error: "Bitte zuerst einen BGG-Benutzernamen im Profil hinterlegen.",
    });
    expect(fetchBggCollectionMock).not.toHaveBeenCalled();
  });

  it("returns only forTrade entries, mapped to bggId/title/imageUrl", async () => {
    fetchBggCollectionMock.mockResolvedValue([
      {
        bggId: 1,
        title: "Ark Nova",
        rating: null,
        forTrade: true,
        wantToPlay: false,
        imageUrl: "https://img/1.jpg",
      },
      {
        bggId: 2,
        title: "Catan",
        rating: null,
        forTrade: false,
        wantToPlay: false,
        imageUrl: null,
      },
    ]);

    const result = await fetchOwnBggForTradeEntries();

    expect(result).toEqual({
      success: true,
      entries: [{ bggId: 1, title: "Ark Nova", imageUrl: "https://img/1.jpg" }],
    });
  });
});

describe("createMarketListingFromBgg", () => {
  it("downloads the BGG image and creates the listing with it", async () => {
    putMock.mockResolvedValue("https://blob/bgg-1.jpg");

    const result = await createMarketListingFromBgg({
      bggId: 1,
      title: "Ark Nova",
      imageUrl: "https://img/1.jpg",
      description: "Top Zustand",
      priceEuros: 30,
      condition: "Sehr gut",
    });

    expect(createMarketListingMock).toHaveBeenCalledWith({
      title: "Ark Nova",
      description: "Top Zustand",
      priceEuros: 30,
      condition: "Sehr gut",
      imageUrls: ["https://blob/bgg-1.jpg"],
      boardGameId: null,
    });
    expect(result).toEqual({ success: true, id: "listing-1" });
  });

  it("links the listing to the matching inventory title (#278)", async () => {
    putMock.mockResolvedValue("https://blob/bgg-1.jpg");
    boardGameFindUniqueMock.mockResolvedValue({ id: "board-game-1" });

    await createMarketListingFromBgg({
      bggId: 1,
      title: "Ark Nova",
      imageUrl: "https://img/1.jpg",
      priceEuros: 30,
      condition: "Sehr gut",
    });

    expect(boardGameFindUniqueMock).toHaveBeenCalledWith({
      where: { bggId: 1 },
      select: { id: true },
    });
    expect(createMarketListingMock).toHaveBeenCalledWith(
      expect.objectContaining({ boardGameId: "board-game-1" }),
    );
  });

  it("creates the listing without an image when there is none to import", async () => {
    await createMarketListingFromBgg({
      bggId: 1,
      title: "Ark Nova",
      imageUrl: null,
      priceEuros: 30,
      condition: "Sehr gut",
    });

    expect(createMarketListingMock).toHaveBeenCalledWith(
      expect.objectContaining({ imageUrls: [] }),
    );
  });

  it("still creates the listing when the BGG image download fails", async () => {
    downloadMock.mockRejectedValue(new Error("nicht abrufbar"));

    await createMarketListingFromBgg({
      bggId: 1,
      title: "Ark Nova",
      imageUrl: "https://img/1.jpg",
      priceEuros: 30,
      condition: "Sehr gut",
    });

    expect(createMarketListingMock).toHaveBeenCalledWith(
      expect.objectContaining({ imageUrls: [] }),
    );
  });
});
