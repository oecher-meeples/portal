import { describe, expect, it } from "vitest";
import { parseLinkedText, safeLinkHref } from "./linked-text";

describe("parseLinkedText (#1114)", () => {
  it("renders a Markdown link with its label and keeps the text around it", () => {
    expect(
      parseLinkedText("Im [Regal im Keller](https://maps.example/a) links"),
    ).toEqual([
      { kind: "text", text: "Im " },
      { kind: "link", text: "Regal im Keller", href: "https://maps.example/a" },
      { kind: "text", text: " links" },
    ]);
  });

  it("links bare URLs without the trailing punctuation", () => {
    expect(parseLinkedText("Siehe https://x.example/plan.")).toEqual([
      { kind: "text", text: "Siehe " },
      {
        kind: "link",
        text: "https://x.example/plan",
        href: "https://x.example/plan",
      },
      { kind: "text", text: "." },
    ]);
  });

  it("links mailto addresses", () => {
    expect(parseLinkedText("[Lager](mailto:lager@example.org)")).toEqual([
      { kind: "link", text: "Lager", href: "mailto:lager@example.org" },
    ]);
    expect(parseLinkedText("mailto:a@b.de")[0]).toMatchObject({
      kind: "link",
      text: "mailto:a@b.de",
    });
  });

  it.each([
    "[x](javascript:alert(1))",
    "[x](data:text/html,hi)",
    "[x](kein-link)",
    "[x](/relativ)",
  ])("keeps unsafe or invalid link %s as plain text", (input) => {
    expect(parseLinkedText(input)).toEqual([{ kind: "text", text: input }]);
  });

  it("returns plain text unchanged and nothing for an empty string", () => {
    expect(parseLinkedText("Keller links")).toEqual([
      { kind: "text", text: "Keller links" },
    ]);
    expect(parseLinkedText("")).toEqual([]);
  });

  it("handles several links in one text", () => {
    const parts = parseLinkedText("[A](https://a.de) und https://b.de");
    expect(parts.filter((p) => p.kind === "link").map((p) => p.text)).toEqual([
      "A",
      "https://b.de",
    ]);
  });
});

describe("safeLinkHref", () => {
  it("allows only http(s) and mailto", () => {
    expect(safeLinkHref("https://a.de")).toBe("https://a.de/");
    expect(safeLinkHref("JAVASCRIPT:alert(1)")).toBeNull();
    expect(safeLinkHref("ftp://a.de")).toBeNull();
  });
});
