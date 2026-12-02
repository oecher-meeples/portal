import { describe, expect, it } from "vitest";
import {
  icsDescriptionToMarkdown,
  keepLineBreaks,
  markdownToExcerpt,
} from "./ics-description";

describe("icsDescriptionToMarkdown (#694)", () => {
  it("lässt Klartext unverändert", () => {
    expect(icsDescriptionToMarkdown("Spieleabend & mehr")).toBe(
      "Spieleabend & mehr",
    );
  });

  it("macht aus <a> einen Markdown-Link und entfernt übrige Tags", () => {
    const html =
      'Infos: <a href="https://example.org/a?x=1&amp;y=2">hier</a><br>Bis dann!';
    expect(icsDescriptionToMarkdown(html)).toBe(
      "Infos: [hier](https://example.org/a?x=1&y=2)\nBis dann!",
    );
  });

  it("verwirft Links mit gefährlichem Schema", () => {
    const html = '<a href="javascript:alert(1)">klick</a>';
    expect(icsDescriptionToMarkdown(html)).toBe("klick");
  });

  it("entfernt Skript-Tags, behält Absätze", () => {
    expect(icsDescriptionToMarkdown("<p>Eins</p><p>Zwei</p>")).toBe(
      "Eins\nZwei",
    );
  });
});

describe("markdownToExcerpt", () => {
  it("reduziert Links auf den Text und behält Zeilenumbrüche (#1007)", () => {
    expect(markdownToExcerpt("Siehe [hier](https://a.b)\nund mehr")).toBe(
      "Siehe hier\nund mehr",
    );
  });

  it("glättet Leerzeichen und mehrfache Leerzeilen", () => {
    expect(markdownToExcerpt("  a   b \n\n\n  c  ")).toBe("a b\nc");
  });
});

describe("keepLineBreaks (#1007)", () => {
  it("macht einzelne Umbrüche zu harten Markdown-Umbrüchen", () => {
    expect(keepLineBreaks("eins\r\nzwei\ndrei")).toBe("eins  \nzwei  \ndrei");
  });

  it("lässt Absätze (Leerzeilen) unverändert", () => {
    expect(keepLineBreaks("eins\n\nzwei")).toBe("eins\n\nzwei");
  });
});
