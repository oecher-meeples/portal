import { describe, expect, it } from "vitest";
import {
  ageUrgency,
  checksUrgency,
  pruneIgnoredLocks,
  storageUrgency,
} from "./action-needed";

const NOW = new Date("2026-12-01T12:00:00Z");
const daysAgo = (days: number, extraMs = 0) =>
  new Date(NOW.getTime() - days * 86_400_000 - extraMs);

describe("ageUrgency — 14 Tage (#858)", () => {
  it.each([
    ["13 days", daysAgo(13), "warning"],
    ["exactly 14 days", daysAgo(14), "warning"],
    ["just over 14 days", daysAgo(14, 1), "danger"],
    ["without a date", null, "warning"],
  ] as const)("%s is %s", (_name, since, expected) => {
    expect(ageUrgency(1, since, NOW)).toBe(expected);
  });

  it("is no action with nothing open", () => {
    expect(ageUrgency(0, daysAgo(30), NOW)).toBeNull();
  });
});

describe("checksUrgency — nach Menge", () => {
  it.each([
    [29, null],
    [30, "warning"],
    [59, "warning"],
    [60, "danger"],
  ] as const)("%i open checks → %s", (count, expected) => {
    expect(checksUrgency(count)).toBe(expected);
  });
});

describe("storageUrgency", () => {
  it.each([
    [74, null],
    [75, "warning"],
    [90, "danger"],
  ] as const)("%i %% → %s", (percent, expected) => {
    expect(storageUrgency(percent)).toBe(expected);
  });
});

describe("pruneIgnoredLocks — 48 Stunden", () => {
  const at = (hours: number) => NOW.getTime() - hours * 3_600_000;

  it("keeps a note shortly before and drops it after 48 hours", () => {
    expect(
      pruneIgnoredLocks(
        { "a@x.de": at(47.9), "b@x.de": at(48), "c@x.de": "kaputt" },
        NOW.getTime(),
      ),
    ).toEqual({ "a@x.de": at(47.9) });
  });

  it("survives invalid storage", () => {
    expect(pruneIgnoredLocks(null)).toEqual({});
  });
});
