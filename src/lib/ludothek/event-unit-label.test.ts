import { describe, expect, it } from "vitest";
import { eventUnitLabel } from "./event-unit-label";

describe("eventUnitLabel (#738)", () => {
  it("combines title and first event day", () => {
    expect(
      eventUnitLabel({
        title: "Spieletag Frühjahr",
        startsAt: new Date("2027-05-10T08:00:00Z"),
      }),
    ).toBe("Spieletag Frühjahr · 2027-05-10");
  });

  it("uses the Berlin calendar day", () => {
    expect(
      eventUnitLabel({
        title: "Nacht",
        startsAt: new Date("2027-05-10T23:30:00Z"),
      }),
    ).toBe("Nacht · 2027-05-11");
  });
});
