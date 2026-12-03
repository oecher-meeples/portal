import { describe, expect, it } from "vitest";
import {
  applyTimeFilter,
  groupByMonth,
  isValidUpcomingPreviewCount,
  matchesTimeFilter,
  selectUpcoming,
  sortNewestFirst,
  todayKey,
} from "./news-time-filter";

const item = (date: string) => ({ date });
const items = [
  item("2026-12-10"),
  item("2026-11-20"),
  item("2026-12-02"),
  item("2026-12-24"),
];
const dates = (result: { date: string }[]) => result.map((i) => i.date);
const today = "2026-12-02";

describe("todayKey (#910)", () => {
  it("uses the Berlin calendar day", () => {
    // 23:30 UTC am 1.12. ist in Berlin bereits der 2.12.
    expect(todayKey(new Date("2026-12-01T23:30:00Z"))).toBe("2026-12-02");
    expect(todayKey(new Date("2026-12-02T10:00:00Z"))).toBe("2026-12-02");
  });
});

describe("matchesTimeFilter", () => {
  it("treats today as upcoming and earlier days as past", () => {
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
  });
});

describe("applyTimeFilter (#976)", () => {
  it("shows upcoming items nearest first", () => {
    expect(dates(applyTimeFilter(items, "bevorstehend", today))).toEqual([
      "2026-12-02",
      "2026-12-10",
      "2026-12-24",
    ]);
  });

  it("shows past items with the most recent first", () => {
    expect(
      dates(
        applyTimeFilter(
          [item("2026-11-20"), item("2026-10-01"), item("2026-11-28")],
          "vergangen",
          today,
        ),
      ),
    ).toEqual(["2026-11-28", "2026-11-20", "2026-10-01"]);
  });
});

describe("sortNewestFirst / selectUpcoming (#976)", () => {
  it("sorts newest first without mutating the input", () => {
    const input = [...items];
    expect(dates(sortNewestFirst(input))[0]).toBe("2026-12-24");
    expect(input).toEqual(items);
  });

  it("takes the next three upcoming items, nearest first", () => {
    expect(
      dates(
        selectUpcoming([...items, item("2027-01-05")], today),
      ),
    ).toEqual(["2026-12-02", "2026-12-10", "2026-12-24"]);
  });
});

describe("groupByMonth (#976)", () => {
  it("groups consecutive items by month and keeps the order", () => {
    const groups = groupByMonth([
      item("2026-12-02"),
      item("2026-12-10"),
      item("2027-01-05"),
    ]);

    expect(groups.map((group) => group.label)).toEqual([
      "Dezember 2026",
      "Januar 2027",
    ]);
    expect(groups[0].items).toHaveLength(2);
  });
});

describe("isValidUpcomingPreviewCount (#979)", () => {
  it("accepts whole numbers from 1 to 10 only", () => {
    expect([1, 3, 10].every(isValidUpcomingPreviewCount)).toBe(true);
    expect(
      [0, 11, 2.5, Number.NaN].some(isValidUpcomingPreviewCount),
    ).toBe(false);
  });
});
