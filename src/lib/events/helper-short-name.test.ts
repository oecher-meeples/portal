import { describe, expect, it } from "vitest";
import { shortHelperName } from "./helper-short-name";

describe("shortHelperName (#1053)", () => {
  it("keeps the full name at normal size", () => {
    expect(shortHelperName("Erika Musterfrau (Gast)", 1)).toBe(
      "Erika Musterfrau (Gast)",
    );
  });

  it("shortens to the first name, then to initials", () => {
    expect(shortHelperName("Erika Musterfrau (Gast)", 0.7)).toBe("Erika");
    expect(shortHelperName("erika musterfrau", 0.5)).toBe("E.M.");
  });

  it("keeps a name made of brackets only", () => {
    expect(shortHelperName("(Gast)", 0.5)).toBe("(Gast)");
  });
});
