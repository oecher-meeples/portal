import { useSyncExternalStore } from "react";

/**
 * Einwilligung „YouTube immer laden“ (#568, § 25 Abs. 1 TDDDG): ohne sie lädt
 * kein YouTube-Player von selbst. Gespeichert wird nur auf dem Gerät, auch für
 * Gäste; Widerruf löscht den Eintrag. Ohne nutzbaren `localStorage` gilt „keine
 * Einwilligung“, das Laden pro Klick bleibt möglich.
 */
export const YOUTUBE_CONSENT_KEY = "youtube-consent";
const GRANTED = "granted";

const listeners = new Set<() => void>();

export function readYoutubeConsent(): boolean {
  try {
    return localStorage.getItem(YOUTUBE_CONSENT_KEY) === GRANTED;
  } catch {
    return false;
  }
}

export function writeYoutubeConsent(granted: boolean): void {
  try {
    if (granted) localStorage.setItem(YOUTUBE_CONSENT_KEY, GRANTED);
    else localStorage.removeItem(YOUTUBE_CONSENT_KEY);
  } catch {
    // Speicher gesperrt (Privatmodus) — dann eben nichts merken.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // `storage` meldet Änderungen aus anderen Tabs.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Gespeicherter Stand, live. Serverseitig immer `false`: das ausgelieferte
 * HTML enthält nie einen Player. */
export function useYoutubeConsent(): boolean {
  return useSyncExternalStore(subscribe, readYoutubeConsent, () => false);
}
