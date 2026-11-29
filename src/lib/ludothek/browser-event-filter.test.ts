import { describe, expect, it } from "vitest";
import { BoardGameKind } from "@prisma/client";
import {
  filterLudothekGames,
  parseLudothekSearchParams,
  type LudothekGame,
} from "./browser";
import { resolveEventFilterView } from "./event-filter";

function game(overrides: Partial<LudothekGame> = {}): LudothekGame {
  return {
    id: "game-1",
    boardGameId: "title-1",
    slug: "arche-nova",
    boardGameSlug: "arche-nova",
    title: "Arche Nova",
    imageUrl: null,
    minPlayers: 1,
    maxPlayers: 4,
    playTimeMinutes: 90,
    weight: 3.7,
    averageRating: 8.5,
    mechanics: ["Engine-Building"],
    categories: [],
    eans: [],
    condition: null,
    inventoryNumber: null,
    bggId: null,
    alternateNames: [],
    secondaryTitle: null,
    languageDependence: null,
    ruleBookLanguages: [],
    publisher: [],
    author: [],
    illustrator: [],
    yearPublished: null,
    editionLanguages: [],
    description: null,
    explainerVideoUrl: null,
    kind: BoardGameKind.BOARDGAME,
    baseGames: [],
    expansions: [],
    zustand: "frei",
    isLoanedOut: false,
    responsibleMeepleId: "meeple-a",
    responsibleName: "Alex",
    responsibleProfilePictureUrl: null,
    responsibleProfilePictureVisibility: "INTERN",
    isUnconfirmed: false,
    unitChain: "Karton 1",
    locationChain: "Karton 1",
    explainerCount: 0,
    hasOpenLfg: false,
    traits: [],
    notes: null,
    isPrivate: false,
    ...overrides,
  };
}

describe("filterLudothekGames", () => {
  describe("Event-Filter (#273, #727)", () => {
    const present = game({ id: "copy-present" });
    const loaned = game({ id: "copy-loaned" });
    const absent = game({ id: "copy-absent" });
    const eventFilter = {
      presentGameCopyIds: new Set(["copy-present", "copy-loaned"]),
      openLoanCopyIds: new Set(["copy-loaned"]),
    };
    const ids = (filters: Parameters<typeof filterLudothekGames>[1]) =>
      filterLudothekGames([present, loaned, absent], filters, {
        eventFilter,
      }).map((g) => g.id);

    it("defaults to event games that are available", () => {
      expect(ids({})).toEqual(["copy-present"]);
    });

    it("adds loaned copies with showLoaned (an/an)", () => {
      expect(ids({ showLoaned: true })).toEqual([
        "copy-present",
        "copy-loaned",
      ]);
    });

    it("shows only loaned copies with hideAvailable + showLoaned (aus/an)", () => {
      expect(ids({ hideAvailable: true, showLoaned: true })).toEqual([
        "copy-loaned",
      ]);
    });

    it("shows nothing with both off (aus/aus)", () => {
      expect(ids({ hideAvailable: true })).toEqual([]);
    });

    it("includes games outside the room with showAllGames", () => {
      expect(ids({ showAllGames: true })).toEqual([
        "copy-present",
        "copy-absent",
      ]);
      expect(ids({ showAllGames: true, showLoaned: true })).toHaveLength(3);
    });

    it("leaves the list untouched without an event filter context", () => {
      expect(
        filterLudothekGames([present, loaned, absent], { showLoaned: false })
          .length,
      ).toBe(3);
    });
  });
});

describe("resolveEventFilterView (#727)", () => {
  it("defaults to event games on, available on, loaned off", () => {
    expect(resolveEventFilterView({})).toEqual({
      eventGames: true,
      available: true,
      loaned: false,
    });
  });

  it("inverts the stored deviations", () => {
    expect(
      resolveEventFilterView({
        showAllGames: true,
        hideAvailable: true,
        showLoaned: true,
      }),
    ).toEqual({ eventGames: false, available: false, loaned: true });
  });

  it("parses the URL params", () => {
    const filters = parseLudothekSearchParams(
      { alleSpiele: "1", ohneVerfuegbare: "1", mitAusgeliehenen: "1" },
      { internal: false },
    );
    expect(filters).toMatchObject({
      showAllGames: true,
      hideAvailable: true,
      showLoaned: true,
    });
  });
});
