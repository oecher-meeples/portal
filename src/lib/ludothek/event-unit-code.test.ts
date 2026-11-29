import { describe, expect, it } from "vitest";
import { eventUnitCode } from "./event-unit-code";

describe("eventUnitCode (#738)", () => {
  it("combines kebab title and first event day", () => {
    expect(
      eventUnitCode({
        title: "Spieletag Frühjahr",
        startsAt: new Date("2027-05-10T08:00:00Z"),
      }),
    ).toBe("OM-EVENT-spieletag-fruehjahr-2027-05-10");
  });

  it("transliterates umlauts and ß", () => {
    expect(
      eventUnitCode({
        title: "Größe Ärger Übung Maß",
        startsAt: new Date("2027-05-10T08:00:00Z"),
      }),
    ).toBe("OM-EVENT-groesse-aerger-uebung-mass-2027-05-10");
  });

  it("uses the Berlin calendar day", () => {
    expect(
      eventUnitCode({
        title: "Nacht",
        startsAt: new Date("2027-05-10T23:30:00Z"),
      }),
    ).toBe("OM-EVENT-nacht-2027-05-11");
  });

  it("falls back to the date for a title without usable characters", () => {
    expect(
      eventUnitCode({
        title: "!!!",
        startsAt: new Date("2027-05-10T08:00:00Z"),
      }),
    ).toBe("OM-EVENT-2027-05-10");
  });
});
