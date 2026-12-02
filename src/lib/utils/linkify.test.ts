import { describe, expect, it } from "vitest";
import { splitLinks } from "./linkify";

const links = (text: string) =>
  splitLinks(text)
    .filter((part) => part.type === "link")
    .map((part) => part.value);
const joined = (text: string) =>
  splitLinks(text)
    .map((part) => part.value)
    .join("");

describe("splitLinks (#1007)", () => {
  it("finds http and https addresses and keeps the text intact", () => {
    const text = "Infos: https://example.org/a und http://example.org/b?x=1#y";

    expect(links(text)).toEqual([
      "https://example.org/a",
      "http://example.org/b?x=1#y",
    ]);
    expect(joined(text)).toBe(text);
  });

  it("leaves punctuation and an unmatched closing bracket outside the link", () => {
    expect(links("Siehe https://example.org/info.")).toEqual([
      "https://example.org/info",
    ]);
    expect(links("(mehr: https://example.org/x), danke!")).toEqual([
      "https://example.org/x",
    ]);
    expect(links("https://de.wikipedia.org/wiki/Spiel_(Sache)")).toEqual([
      "https://de.wikipedia.org/wiki/Spiel_(Sache)",
    ]);
    expect(joined("Siehe https://example.org/info.")).toBe(
      "Siehe https://example.org/info.",
    );
  });

  it("ignores other schemes and bare prefixes", () => {
    expect(links("javascript:alert(1) mailto:a@b.de ftp://x.de")).toEqual([]);
    expect(links("nur https:// ohne Ziel")).toEqual([]);
    expect(links("keine Adresse")).toEqual([]);
  });
});
