import { describe, expect, it } from "vitest";
import {
  buildShortIdUrl,
  classifyScannedSearch,
  formatShortIdSlug,
  parseCopySlug,
  parseShortId,
  shortenScannedText,
  shortIdFromUnitCode,
  isUnitShortId,
  parseUnitMoveLink,
  stripQueryAndHash,
  unitCodeFromShortId,
} from "./short-id";

describe("parseCopySlug (#869)", () => {
  it.each(["3", "inv-3", "INV-3"])("reads %s as inventory number 3", (slug) => {
    expect(parseCopySlug(slug)).toEqual({ kind: "inv", id: 3 });
  });

  it.each(["0", "abc", "3a"])("rejects %s", (slug) => {
    expect(parseCopySlug(slug)).toBeNull();
  });
});

describe("classifyScannedSearch (#570)", () => {
  it.each([
    ["https://192.168.178.100:3002/id/inv-189", "/id/inv-189"],
    ["https://short.oecher-meeples.org/id/box-0001", "/id/box-0001"],
    ["https://short.oecher-meeples.org/id/shelf-c4", "/id/shelf-C4"],
    ["inv-42", "/id/inv-42"],
  ])("routes the short ID %s via the router", (raw, href) => {
    expect(classifyScannedSearch(raw)).toEqual({ kind: "navigate", href });
  });

  it("marks meeple codes as not yet supported (#541)", () => {
    expect(
      classifyScannedSearch("https://short.oecher-meeples.org/id/meeple-abc"),
    ).toEqual({ kind: "unsupported", shortId: { kind: "meeple", id: "abc" } });
  });

  it.each(["4001504311892", "Ark Nova", "https://example.org/spiele/123"])(
    "keeps %s as search text",
    (raw) => {
      expect(classifyScannedSearch(raw)).toEqual({ kind: "search", text: raw });
    },
  );
});

describe("buildShortIdUrl", () => {
  it("builds the fixed public short URL", () => {
    expect(buildShortIdUrl({ kind: "inv", id: 123 })).toBe(
      "https://short.oecher-meeples.org/id/inv-123",
    );
    expect(buildShortIdUrl({ kind: "box", id: "0001" })).toBe(
      "https://short.oecher-meeples.org/id/box-0001",
    );
  });
});

describe("formatShortIdSlug", () => {
  it("joins prefix and id with a dash", () => {
    expect(formatShortIdSlug({ kind: "shelf", id: "0007" })).toBe("shelf-0007");
  });
});

describe("parseShortId", () => {
  it.each([
    "inv-123",
    "https://short.oecher-meeples.org/id/inv-123",
    "http://localhost:3002/id/inv-123",
    "https://portal.example/id/inv-123?utm=x#top",
    "https://short.oecher-meeples.org/id/inv-123/",
    "  INV-123  ",
    "https://short.oecher-meeples.org/inv-123",
    "HTTPS://SHORT.OECHER-MEEPLES.ORG/INV-123/",
    "short.oecher-meeples.org/inv-123?utm=x",
  ])("parses %s as inventory number 123", (raw) => {
    expect(parseShortId(raw)).toEqual({ kind: "inv", id: 123 });
  });

  it("parses unit slugs and keeps leading zeros", () => {
    expect(parseShortId("box-0001")).toEqual({ kind: "box", id: "0001" });
    expect(parseShortId("https://x.example/id/shelf-0012")).toEqual({
      kind: "shelf",
      id: "0012",
    });
  });

  it("accepts free alphanumeric unit codes, normalised to upper case", () => {
    expect(parseShortId("shelf-c4")).toEqual({ kind: "shelf", id: "C4" });
    expect(parseShortId("BOX-a1")).toEqual({ kind: "box", id: "A1" });
  });

  it("parses meeple slugs", () => {
    expect(parseShortId("meeple-cm1abc_2-x")).toEqual({
      kind: "meeple",
      id: "cm1abc_2-x",
    });
  });

  it.each([
    "",
    "inv-abc",
    "inv-0",
    "inv-1.5",
    "inv-",
    "xyz-1",
    "box-A-1",
    "meeple-a b",
    "OM-BOX-0001",
    "https://example.org/inv-123",
    "https://short.oecher-meeples.org.example.org/inv-123",
    "https://short.oecher-meeples.org/foo/inv-123",
    "https://short.oecher-meeples.org/id/",
    "4006381333931",
  ])("rejects %s", (raw) => {
    expect(parseShortId(raw)).toBeNull();
  });
});

describe("unit code mapping", () => {
  it("maps a unit short id to its stored code", () => {
    expect(unitCodeFromShortId({ kind: "box", id: "0001" })).toBe(
      "OM-BOX-0001",
    );
    expect(unitCodeFromShortId({ kind: "shelf", id: "0012" })).toBe(
      "OM-SHELF-0012",
    );
  });

  it("maps a stored code back to its short id", () => {
    expect(shortIdFromUnitCode("OM-BOX-0001")).toEqual({
      kind: "box",
      id: "0001",
    });
    expect(shortIdFromUnitCode("om-shelf-0012")).toEqual({
      kind: "shelf",
      id: "0012",
    });
  });

  it("maps free alphanumeric codes", () => {
    expect(shortIdFromUnitCode("OM-SHELF-C4")).toEqual({
      kind: "shelf",
      id: "C4",
    });
  });

  it("returns null for codes without a short id", () => {
    expect(shortIdFromUnitCode("OM-EVENT-sommerfest")).toBeNull();
    expect(shortIdFromUnitCode("Regal links")).toBeNull();
  });

  it("round-trips", () => {
    const shortId = shortIdFromUnitCode("OM-SHELF-0003");
    expect(shortId && unitCodeFromShortId(shortId)).toBe("OM-SHELF-0003");
  });

  it("maps the unified e- prefix both ways (#1120)", () => {
    expect(unitCodeFromShortId({ kind: "e", id: "0001" })).toBe("OM-E-0001");
    expect(shortIdFromUnitCode("om-e-0001")).toEqual({ kind: "e", id: "0001" });
    expect(parseShortId("https://short.oecher-meeples.org/id/e-0001")).toEqual({
      kind: "e",
      id: "0001",
    });
  });

  it("recognises every unit short id kind (#1120)", () => {
    expect(isUnitShortId({ kind: "e", id: "1" })).toBe(true);
    expect(isUnitShortId({ kind: "box", id: "1" })).toBe(true);
    expect(isUnitShortId({ kind: "inv", id: 1 })).toBe(false);
    expect(isUnitShortId(null)).toBe(false);
  });
});

describe("shortenScannedText (#1076)", () => {
  it.each([
    ["https://short.oecher-meeples.org/inv-161", "inv-161"],
    ["https://short.oecher-meeples.org/id/inv-161", "inv-161"],
    ["https://short.oecher-meeples.org/id/box-0001", "box-0001"],
    ["INV-161", "inv-161"],
  ])("shortens %s", (raw, expected) => {
    expect(shortenScannedText(raw)).toBe(expected);
  });

  it.each(["box-office", "161", "4001504311892", "https://example.org/x"])(
    "leaves %s untouched",
    (raw) => {
      expect(shortenScannedText(raw)).toBe(raw);
    },
  );
});

describe("Scanner ignorieren ?… und #… (#1101)", () => {
  it.each([
    "e-0001?x=1",
    "e-0001#top",
    "short.oecher-meeples.org/e-0001?utm=print",
    "https://short.oecher-meeples.org/e-0001#a",
    "https://short.oecher-meeples.org/id/e-0001?ziel=abc",
    "http://localhost:3002/id/e-0001/?a=b#c",
  ])("reads %s as e-0001", (raw) => {
    expect(parseShortId(raw)).toEqual({ kind: "e", id: "0001" });
  });

  it("strips query and hash", () => {
    expect(stripQueryAndHash(" OM-E-0001?a=b#c ")).toBe("OM-E-0001");
    expect(stripQueryAndHash("inv-12#x")).toBe("inv-12");
    expect(stripQueryAndHash("kiste")).toBe("kiste");
  });
});

describe("parseUnitMoveLink (#1101)", () => {
  it.each([
    "https://neu.oecher-meeples.org/scan?modus=uebergeben&ziel=cmx9",
    "http://localhost:3002/scan/?ziel=cmx9&modus=uebergeben#x",
    "/scan?modus=uebergeben&ziel=cmx9",
  ])("reads the target from %s", (raw) => {
    expect(parseUnitMoveLink(raw)).toBe("cmx9");
  });

  it.each([
    "https://x.org/scan?modus=erhalten&ziel=cmx9",
    "https://x.org/scan?modus=uebergeben",
    "https://x.org/ludothek?modus=uebergeben&ziel=cmx9",
    "e-0001",
  ])("ignores %s", (raw) => {
    expect(parseUnitMoveLink(raw)).toBeNull();
  });
});
