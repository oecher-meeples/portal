import { describe, expect, it } from "vitest";
import { wantedSortValueLabel } from "./wanted-by-others-params";

const fields = {
  averageRating: 7.84,
  loanCount: 12,
  copies: 3,
  lastLoanedAt: new Date("2026-11-14T10:00:00Z"),
};

describe("wantedSortValueLabel (#960)", () => {
  it("zeigt nur den Wert der aktiven Sortierung", () => {
    expect(wantedSortValueLabel("rating", fields)).toBe("BGG-Wertung 7,8");
    expect(wantedSortValueLabel("loans", fields)).toBe("12 Ausleihen");
    expect(wantedSortValueLabel("copies", fields)).toBe("3 Exemplare");
    expect(wantedSortValueLabel("recent", fields)).toMatch(
      /^Zuletzt ausgeliehen /,
    );
  });

  it("zeigt bei Meeples und A–Z keinen Wert (Badge zeigt die Anzahl)", () => {
    expect(wantedSortValueLabel("count", fields)).toBeNull();
    expect(wantedSortValueLabel("title", fields)).toBeNull();
  });

  it("benennt fehlende Werte und Einzahl", () => {
    expect(
      wantedSortValueLabel("rating", { ...fields, averageRating: null }),
    ).toBe("Keine BGG-Wertung");
    expect(wantedSortValueLabel("loans", { ...fields, loanCount: 1 })).toBe(
      "1 Ausleihe",
    );
    expect(wantedSortValueLabel("copies", { ...fields, copies: 1 })).toBe(
      "1 Exemplar",
    );
    expect(
      wantedSortValueLabel("recent", { ...fields, lastLoanedAt: null }),
    ).toBe("Nie ausgeliehen");
  });
});
