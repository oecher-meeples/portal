/**
 * „Event-Test“ (#742): Ein Admin kann das neueste Event im eigenen Browser als
 * laufend simulieren. Kein DB-Feld — der Server liest das Cookie
 * (`event-test=<eventId>`), der Browser spiegelt die Id in `localStorage` und
 * stellt das Cookie damit nach einem Logout oder Cookie-Verlust wieder her.
 * Das Flag wirkt nur auf die Zeit-/Event-Auflösung, nie auf Rechte-Prüfungen.
 */
export const EVENT_TEST_COOKIE = "event-test";
export const EVENT_TEST_STORAGE_KEY = "event-test";
export const EVENT_TEST_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

function readCookie(): string | null {
  const prefix = `${EVENT_TEST_COOKIE}=`;
  const entry = document.cookie
    .split("; ")
    .find((part) => part.startsWith(prefix));
  return entry ? decodeURIComponent(entry.slice(prefix.length)) : null;
}

/** Browser: Cookie und `localStorage` auf denselben Stand bringen (`null` = Flag aus). */
export function writeEventTestFlag(eventId: string | null): void {
  if (eventId) {
    document.cookie = `${EVENT_TEST_COOKIE}=${encodeURIComponent(eventId)}; path=/; max-age=${EVENT_TEST_MAX_AGE_SECONDS}; samesite=lax`;
  } else {
    document.cookie = `${EVENT_TEST_COOKIE}=; path=/; max-age=0; samesite=lax`;
  }
  try {
    if (eventId) localStorage.setItem(EVENT_TEST_STORAGE_KEY, eventId);
    else localStorage.removeItem(EVENT_TEST_STORAGE_KEY);
  } catch {
    // localStorage gesperrt (Privatmodus) — das Cookie allein genügt.
  }
}

/**
 * Browser: fehlt das Cookie, aber `localStorage` kennt die Event-Id (z. B. nach
 * Cookie-Löschung), das Cookie wiederherstellen. `true`, wenn es wiederhergestellt
 * wurde — der Aufrufer lädt die Seite dann neu.
 */
export function restoreEventTestCookie(): boolean {
  if (readCookie()) return false;
  try {
    const stored = localStorage.getItem(EVENT_TEST_STORAGE_KEY);
    if (!stored) return false;
    writeEventTestFlag(stored);
    return true;
  } catch {
    return false;
  }
}
