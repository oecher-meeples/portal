import { describe, expect, it } from "vitest";
import { unitQrFilename, unitQrLabel } from "./unit-qr";

const UNIT = { id: "cmx9", code: "OM-E-0001", label: "Regal: Keller" };

describe("unitQrLabel (#1101)", () => {
  it("encodes the short link", () => {
    expect(unitQrLabel(UNIT, "short-link", "https://app.example")).toEqual({
      content: "https://short.oecher-meeples.org/id/e-0001",
      title: "Regal: Keller",
      subtitle: "OM-E-0001",
    });
  });

  it("encodes the move link with the unit as target", () => {
    expect(unitQrLabel(UNIT, "move", "https://app.example")).toEqual({
      content: "https://app.example/scan?modus=uebergeben&ziel=cmx9",
      title: "Umlagern nach Regal: Keller",
      subtitle: "OM-E-0001",
    });
  });

  it("has no short link for a free code", () => {
    expect(
      unitQrLabel({ ...UNIT, code: "Regal links" }, "short-link", "x"),
    ).toBeNull();
  });
});

describe("unitQrFilename (#1101)", () => {
  it("starts with the code and strips unsafe characters", () => {
    expect(unitQrFilename(UNIT, "short-link")).toBe(
      "OM-E-0001_Regal Keller.png",
    );
    expect(unitQrFilename(UNIT, "move")).toBe(
      "OM-E-0001_Regal Keller_umlagern.png",
    );
  });
});
