import { describe, expect, it } from "vitest";
import {
  isProfilePreview,
  isVisibleInPreview,
  type ProfilePreviewTier,
} from "./profile-preview";

const TIERS: ProfilePreviewTier[] = ["gast", "event-gast", "meeple", "meine"];

describe("isVisibleInPreview (#514)", () => {
  it.each([
    // [Stufe, INTERN, EVENTS, IMMER]
    ["gast", false, false, true],
    ["event-gast", false, true, true],
    ["meeple", true, true, true],
    ["meine", true, true, true],
  ] as const)(
    "%s: INTERN=%s EVENTS=%s IMMER=%s",
    (tier, intern, events, immer) => {
      expect(isVisibleInPreview(tier, "INTERN")).toBe(intern);
      expect(isVisibleInPreview(tier, "EVENTS")).toBe(events);
      expect(isVisibleInPreview(tier, "IMMER")).toBe(immer);
    },
  );
});

describe("isProfilePreview (#514)", () => {
  it("nur „meine“ ist keine Vorschau", () => {
    expect(TIERS.filter(isProfilePreview)).toEqual([
      "gast",
      "event-gast",
      "meeple",
    ]);
  });
});
