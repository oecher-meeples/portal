import { beforeEach, describe, expect, it, vi } from "vitest";

const { upcoming, collection, offers } = vi.hoisted(() => ({
  upcoming: vi.fn(),
  collection: vi.fn(),
  offers: vi.fn(),
}));
vi.mock("@/lib/events/upcoming", () => ({
  findUpcomingEventsVisibleToMembers: upcoming,
}));
vi.mock("@/lib/ludothek/private-collection", () => ({
  getOwnPrivateCollection: collection,
}));
vi.mock("@/lib/ludothek/private-event-loans", () => ({
  listOwnPrivateLoanOffers: offers,
}));

const { loadOwnPrivateCollectionDialogData, summarisePrivateCollection } =
  await import("./own-private-collection-dialog-data");

beforeEach(() => vi.clearAllMocks());

describe("loadOwnPrivateCollectionDialogData (#927)", () => {
  it("bundles entries, the next event and the own offers for it", async () => {
    upcoming.mockResolvedValue([
      { id: "e1", title: "Spieletage" },
      { id: "e2", title: "Später" },
    ]);
    collection.mockResolvedValue([{ id: "p1" }]);
    offers.mockResolvedValue([{ id: "o1" }]);

    const data = await loadOwnPrivateCollectionDialogData("m1");

    expect(data).toEqual({
      entries: [{ id: "p1" }],
      nextEvent: { id: "e1", title: "Spieletage" },
      ownOffers: [{ id: "o1" }],
    });
    expect(offers).toHaveBeenCalledWith("m1", "e1");
  });

  it("loads no offers without an upcoming event", async () => {
    upcoming.mockResolvedValue([]);
    collection.mockResolvedValue([]);

    const data = await loadOwnPrivateCollectionDialogData("m1");

    expect(data.nextEvent).toBeNull();
    expect(data.ownOffers).toEqual([]);
    expect(offers).not.toHaveBeenCalled();
  });
});

describe("summarisePrivateCollection", () => {
  it("counts imported games and the for-trade ones among them", () => {
    expect(
      summarisePrivateCollection([
        { forTrade: false },
        { forTrade: true },
        { forTrade: true },
      ]),
    ).toEqual({ importedCount: 3, forTradeCount: 2 });
  });
});
