import { getStorageTone } from "@/lib/utils/storage-tone";

/**
 * Wann etwas im Admin-Dashboard Handlungsbedarf ist und wie dringend (#858) —
 * die eine Stelle für Grenzen und Einstufung.
 */
export type Urgency = "warning" | "danger";

/** Ein Vorgang ist überfällig, wenn er länger als so viele Tage offen ist. */
export const OVERDUE_AFTER_DAYS = 14;
export const CHECKS_WARNING_FROM = 30;
export const CHECKS_DANGER_FROM = 60;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Offene Vorgänge mit Alter: kritisch, sobald der älteste überfällig ist. */
export function ageUrgency(
  count: number,
  oldestSince: Date | null,
  now: Date = new Date(),
): Urgency | null {
  if (count === 0) return null;
  const overdue =
    oldestSince !== null &&
    now.getTime() - oldestSince.getTime() > OVERDUE_AFTER_DAYS * DAY_MS;
  return overdue ? "danger" : "warning";
}

/** Offene Prüfungen haben kein Alter — hier zählt die Menge. */
export function checksUrgency(count: number): Urgency | null {
  if (count >= CHECKS_DANGER_FROM) return "danger";
  return count >= CHECKS_WARNING_FROM ? "warning" : null;
}

export function storageUrgency(percent: number): Urgency | null {
  const tone = getStorageTone(percent);
  if (tone === "critical") return "danger";
  return tone === "warning" ? "warning" : null;
}

export function oldestDate(dates: Date[]): Date | null {
  return dates.reduce<Date | null>(
    (oldest, date) => (!oldest || date < oldest ? date : oldest),
    null,
  );
}

/** So lange blendet „Ignorieren" eine Login-Sperre in diesem Browser aus. */
export const IGNORE_LOCK_HOURS = 48;

export type IgnoredLocks = Record<string, number>;

/** Verwirft abgelaufene und ungültige Ignorier-Notizen. */
export function pruneIgnoredLocks(
  stored: unknown,
  now: number = Date.now(),
): IgnoredLocks {
  if (typeof stored !== "object" || stored === null) return {};
  return Object.fromEntries(
    Object.entries(stored).filter(
      (entry): entry is [string, number] =>
        typeof entry[1] === "number" &&
        now - entry[1] < IGNORE_LOCK_HOURS * 60 * 60 * 1000,
    ),
  );
}

export type ActionCard = {
  key: string;
  label: string;
  count: number;
  href: string;
  urgency: Urgency;
};
