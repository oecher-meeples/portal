import { describe, expect, it } from "vitest";
import {
  buildMeepleCode,
  isCurrentUnitCode,
  matchesUnitCode,
  nextUnitCode,
  normalizeUnitCode,
  parseScannedCode,
} from "./codes";

describe("nextUnitCode (#1120)", () => {
  it("starts at OM-E-0001", () => {
    expect(nextUnitCode([])).toBe("OM-E-0001");
  });

  it("shares one counter for every kind and ignores old prefixes", () => {
    expect(
      nextUnitCode(["OM-E-0001", "OM-E-0002", "OM-BOX-0003", "OM-SHELF-0004"]),
    ).toBe("OM-E-0003");
  });

  it("fills a gap left by a retired unit instead of only appending", () => {
    expect(nextUnitCode(["OM-E-0001", "OM-E-0003", "OM-E-0004"])).toBe(
      "OM-E-0002",
    );
  });

  it("ignores the fixed OM-E-0000 code for Unsortiert", () => {
    expect(nextUnitCode(["OM-E-0000"])).toBe("OM-E-0001");
  });
});

describe("isCurrentUnitCode (#1120)", () => {
  it.each(["OM-E-0001", "om-e-c4"])("accepts %s", (code) => {
    expect(isCurrentUnitCode(code)).toBe(true);
  });

  it.each(["OM-BOX-0001", "OM-SHELF-0001", "0001", "Regal"])(
    "rejects %s",
    (code) => {
      expect(isCurrentUnitCode(code)).toBe(false);
    },
  );
});

describe("matchesUnitCode (#1120)", () => {
  it.each(["0001", "1", "e-0001", "E-0001", "OM-E-0001", "om-e-00"])(
    "finds OM-E-0001 with %s",
    (query) => {
      expect(matchesUnitCode(query, "OM-E-0001")).toBe(true);
    },
  );

  it("requires a given prefix to match", () => {
    expect(matchesUnitCode("box-0001", "OM-E-0001")).toBe(false);
    expect(matchesUnitCode("box-0001", "OM-BOX-0001")).toBe(true);
    expect(matchesUnitCode("OM-SHELF-0001", "OM-BOX-0001")).toBe(false);
  });

  it("finds an old code by number alone", () => {
    expect(matchesUnitCode("0007", "OM-BOX-0007")).toBe(true);
  });

  it("does not match unrelated text or an empty query", () => {
    expect(matchesUnitCode("Regal", "OM-E-0001")).toBe(false);
    expect(matchesUnitCode("0002", "OM-E-0001")).toBe(false);
    expect(matchesUnitCode("  ", "OM-E-0001")).toBe(false);
    expect(matchesUnitCode("e-", "OM-E-0001")).toBe(false);
  });
});

describe("parseScannedCode", () => {
  it.each([
    "https://short.oecher-meeples.org/id/inv-123",
    "http://localhost:3002/id/inv-123",
    "inv-123",
  ])("recognises an exemplar short id in %s (#547)", (raw) => {
    expect(parseScannedCode(raw)).toEqual({
      kind: "copy",
      inventoryNumber: 123,
    });
  });

  it("reads a move link as the unit id (#1101)", () => {
    expect(
      parseScannedCode("https://x.org/scan?modus=uebergeben&ziel=cmx9"),
    ).toEqual({ kind: "unit-id", unitId: "cmx9" });
  });

  it.each(["OM-E-0001?x=1", "OM-E-0001#a", "https://x.org/id/e-0001?a"])(
    "ignores query and hash in %s (#1101)",
    (raw) => {
      expect(parseScannedCode(raw)).toEqual({
        kind: "unit",
        value: "OM-E-0001",
      });
    },
  );

  it("ignores query and hash after an ean (#1101)", () => {
    expect(parseScannedCode("4001504311892?x")).toEqual({
      kind: "ean",
      value: "4001504311892",
    });
  });

  it("maps the new unit short id to its code (#1120)", () => {
    expect(
      parseScannedCode("https://short.oecher-meeples.org/id/e-0001"),
    ).toEqual({ kind: "unit", value: "OM-E-0001" });
    expect(parseScannedCode("om-e-0001")).toEqual({
      kind: "unit",
      value: "OM-E-0001",
    });
  });

  it("maps a unit short id to its stored code (#547)", () => {
    expect(
      parseScannedCode("https://short.oecher-meeples.org/id/shelf-0002"),
    ).toEqual({ kind: "unit", value: "OM-SHELF-0002" });
  });

  it("maps a meeple short id to the meeple id", () => {
    expect(parseScannedCode("https://x.example/id/meeple-cm1abc")).toEqual({
      kind: "meeple",
      value: "cm1abc",
    });
  });

  it("recognises a box code", () => {
    expect(parseScannedCode("OM-BOX-0001")).toEqual({
      kind: "unit",
      value: "OM-BOX-0001",
    });
  });

  it("recognises a shelf code case-insensitively", () => {
    expect(parseScannedCode("om-shelf-c4".toUpperCase())).toEqual({
      kind: "unit",
      value: "OM-SHELF-C4",
    });
  });

  it("recognises a valid ean-13", () => {
    expect(parseScannedCode("5901234123457")).toEqual({
      kind: "ean",
      value: "5901234123457",
    });
  });

  it("recognises a valid ean-8", () => {
    expect(parseScannedCode("40170725")).toEqual({
      kind: "ean",
      value: "40170725",
    });
  });

  it("treats nonsense as unknown", () => {
    expect(parseScannedCode("hallo welt")).toEqual({
      kind: "unknown",
      value: "hallo welt",
    });
  });

  it("treats the wrong digit count as unknown, not an ean", () => {
    expect(parseScannedCode("12345")).toEqual({
      kind: "unknown",
      value: "12345",
    });
  });

  // #465: Meeple-QR-Code — statisch an die Meeple-Id gebunden.
  it("recognises a Meeple's personal QR code", () => {
    expect(parseScannedCode("OM-MEEPLE-clx8f0000000abcdef")).toEqual({
      kind: "meeple",
      value: "clx8f0000000abcdef",
    });
  });
});

describe("buildMeepleCode (#465)", () => {
  it("builds the QR content for a Meeple's personal code", () => {
    expect(buildMeepleCode("clx8f0000000abcdef")).toBe(
      "OM-MEEPLE-clx8f0000000abcdef",
    );
  });

  it("round-trips through parseScannedCode", () => {
    const meepleId = "clx8f0000000abcdef";
    expect(parseScannedCode(buildMeepleCode(meepleId))).toEqual({
      kind: "meeple",
      value: meepleId,
    });
  });
});

describe("normalizeUnitCode (#547)", () => {
  it("resolves a scanned unit label to its code", () => {
    expect(
      normalizeUnitCode("https://short.oecher-meeples.org/id/box-0007"),
    ).toBe("OM-BOX-0007");
  });

  it.each(["0001", "1", "e-0001", "OM-E-0001"])(
    "adds the optional prefix to %s (#1120)",
    (raw) => {
      expect(normalizeUnitCode(raw)).toBe("OM-E-0001");
    },
  );

  it("upper-cases a typed code", () => {
    expect(normalizeUnitCode(" om-shelf-c4 ")).toBe("OM-SHELF-C4");
  });

  it("keeps a freely chosen new code", () => {
    expect(normalizeUnitCode("regal-links")).toBe("REGAL-LINKS");
  });
});
