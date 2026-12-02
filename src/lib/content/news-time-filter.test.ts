import { describe, expect, it } from "vitest";
import {
  applyTimeFilterAndSort,
  matchesTimeFilter,
  todayKey,
} from "./news-time-filter";

const item = (date: string) => ({ date });
const items = [
  item("2026-12-10"),
  item("2026-11-20"),
  item("2026-12-02"),
  item("2026-12-24"),
];

describe("todayKey (#910)", () => {
  it("uses the Berlin calendar day", () => {
    // 23:30 UTC am 1.12. ist in Berlin bereits der 2.12.
    expect(todayKey(new Date("2026-12-01T23:30:00Z"))).toBe("2026-12-02");
    expect(todayKey(new Date("2026-12-02T10:00:00Z"))).toBe("2026-12-02");
  });
});

describe("matchesTimeFilter", () => {
  it("treats today as upcoming and earlier days as past", () => {
    const today = "2026-12-02";
    expect(matchesTimeFilter(item("2026-12-02"), "bevorstehend", today)).toBe(
      true,
    );
    expect(matchesTimeFilter(item("2026-12-01"), "bevorstehend", today)).toBe(
      false,
    );
    expect(matchesTimeFilter(item("2026-12-01"), "vergangen", today)).toBe(
      true,
    );
    expect(matchesTimeFilter(item("2026-12-02"), "vergangen", today)).toBe(
      false,
    );
    expect(matchesTimeFilter(item("2020-01-01"), "alle", today)).toBe(true);
  });
});

describe("applyTimeFilterAndSort", () => {
  const today = "2026-12-02";
  const dates = (result: { date: string }[]) => result.map((i) => i.date);

  it("shows upcoming items nearest first with 'naechste'", () => {
    expect(
      dates(
        applyTimeFilterAndSort(
          items,
          { time: "bevorstehend", sort: "naechste" },
          today,
        ),
      ),
    ).toEqual(["2026-12-02", "2026-12-10", "2026-12-24"]);
  });

  it("shows past items newest first with 'neueste'", () => {
    expect(
      dates(
        applyTimeFilterAndSort(
          items,
          { time: "vergangen", sort: "neueste" },
          today,
        ),
      ),
    ).toEqual(["2026-11-20"]);
  });

  it("sorts everything descending by default and does not mutate the input", () => {
    const copy = [...items];
    expect(
      dates(
        applyTimeFilterAndSort(items, { time: "alle", sort: "neueste" }, today),
      ),
    ).toEqual(["2026-12-24", "2026-12-10", "2026-12-02", "2026-11-20"]);
    expect(items).toEqual(copy);
  });
});
