/**
 * Wanduhr-Rechnung in Europe/Berlin, unabhängig von der Laufzeit-Zeitzone
 * (Server läuft in UTC, Browser in Berliner Zeit, #930). Einzige Stelle für
 * „Minuten seit Mitternacht“ ⇄ Zeitpunkt — Client und Server nutzen sie
 * gemeinsam.
 */
export const BERLIN_TIME_ZONE = "Europe/Berlin";

const BERLIN_PARTS = new Intl.DateTimeFormat("en-US", {
  timeZone: BERLIN_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

/** Wanduhr in Berlin als UTC-Millisekunden-Zahl (Y-M-D h:m:s wie angezeigt). */
export function berlinWallClockMs(instant: Date): number {
  const parts = Object.fromEntries(
    BERLIN_PARTS.formatToParts(instant).map((p) => [p.type, Number(p.value)]),
  );
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
}

/** Abstand Berlin − UTC zum Zeitpunkt `instant` (Sommerzeit berücksichtigt). */
export function berlinOffsetMs(instant: Date): number {
  return (
    berlinWallClockMs(instant) - Math.floor(instant.getTime() / 1000) * 1000
  );
}

/** Der Zeitpunkt, an dem die Berliner Wanduhr `wallMs` (als UTC-Zahl
 * ausgedrückt) zeigt — sommerzeitfest. */
export function berlinWallClockToDate(wallMs: number): Date {
  const firstGuess = wallMs - berlinOffsetMs(new Date(wallMs));
  return new Date(wallMs - berlinOffsetMs(new Date(firstGuess)));
}

/** Minuten seit Mitternacht (Berliner Wanduhr) eines Zeitpunkts. */
export function berlinMinutesOfDay(instant: Date): number {
  const wall = new Date(berlinWallClockMs(instant));
  return wall.getUTCHours() * 60 + wall.getUTCMinutes();
}
