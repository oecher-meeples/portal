import { describe, expect, it } from "vitest";
import {
  minutesSinceMidnight,
  formatMinutesAsTime,
  combineDateAndMinutes,
} from "./time-of-day";

// Alle Werte hängen an der Berliner Wanduhr, nicht an der Laufzeit-Zeitzone
// (#930: Server läuft in UTC, Browser in Berlin).
describe("minutesSinceMidnight", () => {
  it("converts an ISO datetime to Berlin minutes since midnight (summer)", () => {
    expect(minutesSinceMidnight("2026-10-10T12:30:00Z")).toBe(870); // 14:30 MESZ
  });

  it("converts in winter time as well", () => {
    expect(minutesSinceMidnight("2026-12-04T17:00:00Z")).toBe(18 * 60); // 18:00 MEZ
  });

  it("is 0 at Berlin midnight", () => {
    expect(minutesSinceMidnight("2026-10-09T22:00:00Z")).toBe(0);
  });
});

describe("formatMinutesAsTime", () => {
  it("formats minutes as zero-padded HH:mm", () => {
    expect(formatMinutesAsTime(870)).toBe("14:30");
  });

  it("pads single-digit hours and minutes", () => {
    expect(formatMinutesAsTime(65)).toBe("01:05");
  });
});

describe("combineDateAndMinutes", () => {
  it("builds the instant at which Berlin shows the given time", () => {
    const result = combineDateAndMinutes("2026-10-10T00:00:00.000Z", 870);

    expect(result.toISOString()).toBe("2026-10-10T12:30:00.000Z");
  });

  it("uses winter time outside DST", () => {
    const result = combineDateAndMinutes("2026-12-04T00:00:00.000Z", 18 * 60);

    expect(result.toISOString()).toBe("2026-12-04T17:00:00.000Z");
  });

  it("treats 24:00 as midnight of the next day", () => {
    const result = combineDateAndMinutes("2026-12-04T00:00:00.000Z", 1440);

    expect(result.toISOString()).toBe("2026-12-04T23:00:00.000Z");
  });

  it("round-trips with minutesSinceMidnight for every slider step", () => {
    for (let minutes = 0; minutes < 1440; minutes += 15) {
      const instant = combineDateAndMinutes(
        "2026-03-29T00:00:00.000Z",
        minutes,
      );
      // 29.03.2026 ist der Sommerzeit-Wechsel — 02:00–03:00 existiert nicht.
      if (minutes >= 120 && minutes < 180) continue;
      expect(minutesSinceMidnight(instant.toISOString())).toBe(minutes);
    }
  });
});
