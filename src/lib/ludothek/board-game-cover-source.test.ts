import { describe, expect, it } from "vitest";
import { coverNameFromSource, showsSameCover } from "./board-game-cover-source";

const BGG =
  "https://cf.geekdo-images.com/abc__original/img/x=/0x0/filters:format(jpeg)/pic123.jpg";
const OWN =
  "https://files.example/meeples/board-game-covers/pic123-Ab_-Cd34EfG.jpg";

describe("coverNameFromSource (#1061)", () => {
  it("keeps the file name of the source", () => {
    expect(coverNameFromSource(BGG)).toBe("pic123");
    expect(coverNameFromSource("https://x.org/Mein%20Bild.png?v=2")).toBe(
      "Mein-20Bild",
    );
    expect(coverNameFromSource("https://x.org/")).toBe("cover");
  });
});

describe("showsSameCover", () => {
  it("recognises our own copy of a source image", () => {
    expect(showsSameCover(OWN, BGG)).toBe(true);
    expect(showsSameCover(BGG, BGG)).toBe(true);
    expect(showsSameCover(null, null)).toBe(true);
  });

  it("tells different images apart", () => {
    expect(showsSameCover(OWN, BGG.replace("pic123", "pic999"))).toBe(false);
    expect(showsSameCover("https://x.org/pic123-Ab_-Cd34EfG.jpg", BGG)).toBe(
      false,
    );
    expect(showsSameCover(OWN, null)).toBe(false);
    expect(showsSameCover(null, BGG)).toBe(false);
  });
});
