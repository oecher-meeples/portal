"use client";

/**
 * Veralteter Client nach einem Deploy (#1104): Die offene Seite stammt aus
 * dem alten Build, der Server kennt deren Server Actions nicht mehr. Ein
 * Neuladen der Seite behebt das.
 */
export const STALE_DEPLOYMENT_MESSAGE =
  "Webseiten-Update erforderlich. Seite aktualisieren.";

/** Fenster-Event, auf das `<StaleDeploymentNotice>` hört. */
export const STALE_DEPLOYMENT_EVENT = "portal:stale-deployment";

/**
 * Wie `unstable_isUnrecognizedActionError` aus `next/navigation`, aber über
 * den Fehlernamen statt `instanceof` — so bleibt der Baustein unabhängig von
 * Test-Mocks für `next/navigation`.
 */
export function isStaleDeploymentError(error: unknown): boolean {
  return error instanceof Error && error.name === "UnrecognizedActionError";
}

/** Zeigt den globalen Hinweis „Seite aktualisieren“ an. */
export function notifyStaleDeployment() {
  window.dispatchEvent(new Event(STALE_DEPLOYMENT_EVENT));
}

/**
 * Text für einen abgefangenen Action-Fehler: beim veralteten Client die
 * Update-Meldung (und der globale Hinweis geht auf), sonst die Fehlermeldung.
 */
export function caughtActionErrorText(
  caught: unknown,
  fallback = "Unbekannter Fehler.",
): string {
  if (isStaleDeploymentError(caught)) {
    notifyStaleDeployment();
    return STALE_DEPLOYMENT_MESSAGE;
  }
  return caught instanceof Error ? caught.message : fallback;
}
