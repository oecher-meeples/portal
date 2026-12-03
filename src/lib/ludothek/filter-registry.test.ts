import { describe, expect, it } from "vitest";
import {
  DEFAULT_VISIBLE_FILTER_IDS,
  availableFilterDefs,
  effectiveVisibleFilterIds,
  reviveVisibleFilterIds,
} from "./filter-registry";
import type { LudothekFilters } from "./browser";

const NO_FILTERS = {} as LudothekFilters;

describe("filter registry (#578)", () => {
  it("shows by default Spieler, Dauer, Bewertung, Komplexität, Weitere Filter, Zustand", () => {
    expect(DEFAULT_VISIBLE_FILTER_IDS).toEqual([
      "players",
      "duration",
      "rating",
      "weight",
      "more",
      "zustand",
    ]);
  });

  it("hides the Zustand group from guests", () => {
    expect(availableFilterDefs(false).map((d) => d.id)).not.toContain(
      "zustand",
    );
    expect(availableFilterDefs(true).map((d) => d.id)).toContain("zustand");
    expect(
      effectiveVisibleFilterIds(DEFAULT_VISIBLE_FILTER_IDS, NO_FILTERS, false),
    ).not.toContain("zustand");
  });

  it("keeps a hidden filter visible while it is active via URL", () => {
    const filters = { publisher: "Feuerland" } as LudothekFilters;
    expect(effectiveVisibleFilterIds([], filters, true).has("publisher")).toBe(
      true,
    );
    expect(effectiveVisibleFilterIds([], NO_FILTERS, true).size).toBe(0);
  });

  it("treats empty multi-selects as inactive and ranges by any bound", () => {
    const filters = { mechanics: [], weightTo: 2.5 } as LudothekFilters;
    const visible = effectiveVisibleFilterIds([], filters, true);
    expect(visible.has("mechanics")).toBe(false);
    expect(visible.has("weight")).toBe(true);
  });

  it("falls back to the defaults for invalid stored values, drops unknown ids", () => {
    expect(reviveVisibleFilterIds("kaputt")).toEqual(
      DEFAULT_VISIBLE_FILTER_IDS,
    );
    expect(reviveVisibleFilterIds(["year", "gibtsnicht", 3])).toEqual(["year"]);
  });
});
