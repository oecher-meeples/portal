import { describe, expect, it } from "vitest";
import {
  hasNumberPlaceholder,
  planBulkUnitLabels,
} from "@/lib/ludothek/storage-unit-bulk-plan";

describe("planBulkUnitLabels", () => {
  it("nummeriert ab 1", () => {
    expect(planBulkUnitLabels("Regal x", 3, [])).toEqual([
      "Regal 1",
      "Regal 2",
      "Regal 3",
    ]);
  });

  it("überspringt vergebene Labels, Anzahl zählt neue Einheiten", () => {
    expect(
      planBulkUnitLabels("Regal x", 3, ["Regal 1", "regal 3", "Box 2"]),
    ).toEqual(["Regal 2", "Regal 4", "Regal 5"]);
  });

  it("ersetzt nur das alleinstehende x", () => {
    expect(planBulkUnitLabels("Box x Lexikon", 1, [])).toEqual([
      "Box 1 Lexikon",
    ]);
  });
});

describe("hasNumberPlaceholder", () => {
  it("erkennt nur ein alleinstehendes x", () => {
    expect(hasNumberPlaceholder("Fach x")).toBe(true);
    expect(hasNumberPlaceholder("Box")).toBe(false);
    expect(hasNumberPlaceholder("Lexikon")).toBe(false);
  });
});
