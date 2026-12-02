import { describe, expect, it } from "vitest";
import { parseLfgTab } from "./lfg-tab";

describe("parseLfgTab", () => {
  it("erkennt den Wunsch-Tab", () => {
    expect(parseLfgTab("wunsch")).toBe("wunsch");
  });

  it("fällt bei fehlendem, unbekanntem oder mehrfachem Wert auf Gesuche zurück", () => {
    expect(parseLfgTab(undefined)).toBe("gesuche");
    expect(parseLfgTab("foo")).toBe("gesuche");
    expect(parseLfgTab(["wunsch", "gesuche"])).toBe("gesuche");
  });
});
