import { describe, expect, it } from "vitest";
import { findAdminBestandMatch } from "./admin-bestand-search";

const game = {
  title: "Catan",
  inventoryNumber: 42,
  eans: ["4001504311892"],
  bggId: 13,
};

function matchesAdminBestandSearch(
  ...args: Parameters<typeof findAdminBestandMatch>
) {
  return findAdminBestandMatch(...args) !== null;
}

describe("matchesAdminBestandSearch", () => {
  it("matches on a title substring, case-insensitively", () => {
    expect(matchesAdminBestandSearch(game, "cat")).toBe(true);
    expect(matchesAdminBestandSearch(game, "CATAN")).toBe(true);
  });

  it("matches on an exact EAN", () => {
    expect(matchesAdminBestandSearch(game, "4001504311892")).toBe(true);
  });

  it("matches on any of several EANs, normalised", () => {
    const multi = { ...game, eans: ["4001504311892", "9783897775329"] };
    expect(matchesAdminBestandSearch(multi, "978-3897775329")).toBe(true);
  });

  it("does not match on a partial EAN", () => {
    expect(matchesAdminBestandSearch(game, "400150431")).toBe(false);
  });

  it("matches on an exact BGG-ID", () => {
    expect(matchesAdminBestandSearch(game, "13")).toBe(true);
  });

  it("does not match when nothing lines up", () => {
    expect(matchesAdminBestandSearch(game, "carcassonne")).toBe(false);
  });

  it("returns true for an empty search term", () => {
    expect(matchesAdminBestandSearch(game, "")).toBe(true);
  });

  it("does not match a numeric search against a null EAN/BGG-ID", () => {
    expect(
      matchesAdminBestandSearch(
        { title: "Catan", inventoryNumber: null, eans: [], bggId: null },
        "13",
      ),
    ).toBe(false);
  });

  it("matches on an alternate name substring, case-insensitively (#187)", () => {
    const gameWithAlternate = {
      ...game,
      alternateNames: ["Die Siedler von Catan"],
    };

    expect(matchesAdminBestandSearch(gameWithAlternate, "siedler")).toBe(true);
    expect(matchesAdminBestandSearch(gameWithAlternate, "SIEDLER")).toBe(true);
  });

  it("does not match when alternateNames is omitted entirely", () => {
    expect(matchesAdminBestandSearch(game, "siedler")).toBe(false);
  });
});

describe("findAdminBestandMatch — Inventarnummer und Trefferstellen (#1029)", () => {
  it("matches on an exact inventory number only", () => {
    expect(findAdminBestandMatch(game, " 42 ")?.inventoryNumber).toBe(true);
    expect(findAdminBestandMatch(game, "4")).toBeNull();
  });

  it("reports every field a number hits", () => {
    expect(
      findAdminBestandMatch({ ...game, inventoryNumber: 13 }, "13"),
    ).toMatchObject({ inventoryNumber: true, bggId: true, ean: null });
  });

  it("returns the matched EAN and alternate name", () => {
    expect(findAdminBestandMatch(game, "400-1504311892")?.ean).toBe(
      "4001504311892",
    );
    expect(
      findAdminBestandMatch(
        { ...game, alternateNames: ["Die Siedler"] },
        "siedler",
      ),
    ).toMatchObject({ title: false, alternateName: "Die Siedler" });
  });

  it("highlights nothing for an empty search term", () => {
    expect(findAdminBestandMatch(game, "  ")).toMatchObject({
      title: false,
      inventoryNumber: false,
    });
  });
});

describe("Etikett-Codes in der Suche (#1076)", () => {
  it.each([
    "inv-42",
    "https://short.oecher-meeples.org/inv-42",
    "https://short.oecher-meeples.org/id/inv-42",
  ])("finds the copy for %s", (search) => {
    expect(findAdminBestandMatch(game, search)?.inventoryNumber).toBe(true);
  });

  it("does not take a unit or BGG-ID for the prefixed number", () => {
    expect(findAdminBestandMatch(game, "box-42")).toBeNull();
    expect(findAdminBestandMatch(game, "inv-13")).toBeNull();
  });
});
