import { describe, expect, it } from "vitest";
import {
  eventBetriebHref,
  resolveEventBetriebTab,
  visibleEventBetriebTabs,
} from "./event-betrieb-tabs";

describe("visibleEventBetriebTabs (#720)", () => {
  it("shows Verleih and Info with only event:games", () => {
    expect(
      visibleEventBetriebTabs({ canGames: true, canStats: false }),
    ).toEqual(["verleih", "privat", "info", "schichtplan"]);
  });

  it("shows Info and Auswertung with only event:stats", () => {
    expect(
      visibleEventBetriebTabs({ canGames: false, canStats: true }),
    ).toEqual(["info", "schichtplan", "auswertung"]);
  });

  it("shows all tabs with both permissions", () => {
    expect(visibleEventBetriebTabs({ canGames: true, canStats: true })).toEqual(
      ["verleih", "privat", "info", "schichtplan", "auswertung"],
    );
  });

  it("shows nothing without a permission", () => {
    expect(
      visibleEventBetriebTabs({ canGames: false, canStats: false }),
    ).toEqual([]);
  });
});

describe("resolveEventBetriebTab", () => {
  it("falls back to the first visible tab for unknown or hidden values", () => {
    expect(resolveEventBetriebTab(undefined, ["info", "auswertung"])).toBe(
      "info",
    );
    expect(resolveEventBetriebTab("verleih", ["info", "auswertung"])).toBe(
      "info",
    );
    expect(resolveEventBetriebTab("auswertung", ["info", "auswertung"])).toBe(
      "auswertung",
    );
    expect(resolveEventBetriebTab("info", [])).toBeNull();
  });
});

describe("eventBetriebHref", () => {
  it("omits the default tab", () => {
    expect(eventBetriebHref("verleih")).toBe("/event-ausleihe");
    expect(eventBetriebHref("info")).toBe("/event-ausleihe?tab=info");
  });

  it("keeps the chosen event across tabs (#741)", () => {
    expect(eventBetriebHref("verleih", "e1")).toBe("/event-ausleihe?event=e1");
    expect(eventBetriebHref("privat", "e1")).toBe(
      "/event-ausleihe?tab=privat&event=e1",
    );
  });
});
