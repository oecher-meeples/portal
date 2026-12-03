import { describe, expect, it } from "vitest";
import {
  matchGuestToOptions,
  meepleLinkLabel,
  plainGuestName,
} from "./guest-link-match";

describe("meepleLinkLabel (#821)", () => {
  it("formats full name plus display name", () => {
    expect(
      meepleLinkLabel({
        id: "m1",
        displayName: "Andi",
        firstName: "André",
        lastName: "Neumann",
      }),
    ).toBe("André Neumann (Andi)");
  });

  it("falls back to the display name without a real name", () => {
    expect(
      meepleLinkLabel({
        id: "m1",
        displayName: "Andi",
        firstName: null,
        lastName: null,
      }),
    ).toBe("Andi");
  });
});

describe("matchGuestToOptions (#821)", () => {
  const options = [
    { id: "1", label: "André Neumann (Andi)" },
    { id: "2", label: "André Schmidt (Schmiddy)" },
    { id: "3", label: "Antonia Weber (Toni)" },
  ];

  it("strips the Gast suffix", () => {
    expect(plainGuestName("Andre N. (Gast)")).toBe("Andre N.");
  });

  it("matches abbreviated last names and ignores diacritics", () => {
    expect(matchGuestToOptions("Andre N. (Gast)", options)).toEqual([
      options[0],
    ]);
  });

  it("returns several matches when the name is ambiguous", () => {
    expect(matchGuestToOptions("Andre", options)).toHaveLength(2);
  });

  it("returns nothing for unknown names", () => {
    expect(matchGuestToOptions("Zoe", options)).toEqual([]);
  });
});
