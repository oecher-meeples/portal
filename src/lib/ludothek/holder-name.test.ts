import { describe, expect, it } from "vitest";
import {
  externalNameFromNote,
  holderName,
  holderNameWithNickname,
} from "./holder-name";

const member = (meeple: { displayName: string } | null) => ({
  firstName: "Erika",
  lastName: "Musterfrau",
  email: null,
  meeple,
});

describe("Namensregel für Halter (#854)", () => {
  it("shows games:manage the real name", () => {
    expect(holderName(member({ displayName: "eri" }), true)).toBe(
      "Erika Musterfrau",
    );
  });

  it("shows others the Meeple's display name", () => {
    expect(holderName(member({ displayName: "eri" }), false)).toBe("eri");
  });

  it("shows others „Anonymer Meeple“ without a Meeple record", () => {
    expect(holderName(member(null), false)).toBe("Anonymer Meeple");
  });

  it("shows the Spielewart „Vorname Nachname (Nickname)“ (#899)", () => {
    expect(holderNameWithNickname(member({ displayName: "eri" }))).toBe(
      "Erika Musterfrau (eri)",
    );
  });

  it("skips the nickname when it equals the full name or is missing", () => {
    expect(
      holderNameWithNickname(member({ displayName: "Erika Musterfrau" })),
    ).toBe("Erika Musterfrau");
    expect(holderNameWithNickname(member(null))).toBe("Erika Musterfrau");
  });

  it.each([
    ["An extern weitergegeben: Tommy ", "Tommy"],
    ["Freitext", "Freitext"],
    [null, ""],
  ])("reads the external name from %s", (note, expected) => {
    expect(externalNameFromNote(note)).toBe(expected);
  });
});
