import type { GameZustand } from "@/lib/ludothek/holdings-lookup";

/**
 * Welche Aktion an einem Exemplar gerade Sinn ergibt (#548) — eine Regel für
 * das Aktionsmenü der Exemplar-Liste und die Quick-Actions der
 * Detailseite mit vorausgewähltem Exemplar. Die Server Actions prüfen
 * weiterhin selbst; das hier blendet nur aus, was ohnehin scheitern würde
 * oder fachlich unsinnig ist (z. B. etwas zurückgeben, das man nicht hat).
 */

export type CopyActionKey =
  | "borrow"
  | "give"
  | "receive"
  | "relocate"
  | "completeness-check"
  | "condition"
  | "deinventorise";

export const COPY_ACTION_LABELS: Record<CopyActionKey, string> = {
  borrow: "Ausleihen",
  give: "Weitergeben",
  receive: "Erhalten",
  relocate: "Umlagern",
  "completeness-check": "Prüfung anfordern",
  condition: "Exemplar bearbeiten",
  deinventorise: "Deinventarisieren",
};

/** Aufenthalts-Aktionen — für jeden Meeple, je nach Zustand. */
export const AUFENTHALT_ACTIONS = [
  "borrow",
  "give",
  "receive",
  "relocate",
] as const satisfies readonly CopyActionKey[];

/** Verwaltungs-Aktionen — nur mit `games:manage`. */
export const VERWALTUNG_ACTIONS = [
  "completeness-check",
  "condition",
  "deinventorise",
] as const satisfies readonly CopyActionKey[];

export type CopyActionSubject = {
  zustand: GameZustand;
  /** Ob die aktuelle Session das Exemplar gerade hält (#128). Fehlt der
   * Wert, gilt das bisherige Verhalten: nicht einschränken. */
  isMine?: boolean;
  /** Der offene Aufenthalt bei einer Person ist noch unbestätigt. */
  isUnconfirmed?: boolean;
  /** Liegt nur „zur Weitergabe" bei der Person, ohne Ausleihe (#852). */
  isPassOnly?: boolean;
};

export type CopyActionContext = { canManageGames: boolean };

function isHeldByPerson(zustand: GameZustand): boolean {
  return (
    zustand === "ausgeliehen-verfuegbar" ||
    zustand === "ausgeliehen-nicht-verfuegbar"
  );
}

/** Liegt verfügbar in einer Einheit (inkl. „Unsortiert") — Voraussetzung
 * fürs Ausleihen (`borrowGame` braucht eine Einheit als Ausgangspunkt). */
function isBorrowable(zustand: GameZustand): boolean {
  return zustand === "frei" || zustand === "nicht-erfasst";
}

export function isCopyActionAvailable(
  action: CopyActionKey,
  copy: CopyActionSubject,
  { canManageGames }: CopyActionContext,
): boolean {
  // Privatbesitz hat kein echtes `GameCopy` dahinter — keine Aktionen.
  if (copy.zustand === "privat") return false;

  switch (action) {
    // #852: auch wenn das Spiel schon bestätigt „zur Weitergabe" bei mir
    // liegt — dann als zusätzliche Buchung.
    case "borrow":
      return (
        isBorrowable(copy.zustand) ||
        (isHeldByPerson(copy.zustand) &&
          copy.isMine === true &&
          copy.isPassOnly === true &&
          copy.isUnconfirmed !== true)
      );
    // Umlagern geht von einer Einheit aus (`relocateGame`) — auch ein
    // Exemplar in Wartung lässt sich umlagern, ein verliehenes nicht.
    case "relocate":
      return !isHeldByPerson(copy.zustand);
    // Weitergeben setzt eine haltende Person voraus (#405); ein normaler
    // Meeple nur eigene Exemplare, `games:manage` jedes (#274/#290).
    case "give":
      return (
        isHeldByPerson(copy.zustand) &&
        (canManageGames || (copy.isMine ?? true))
      );
    // #852: bekommen kann ich nur, was nicht schon bestätigt bei mir liegt;
    // einen unbestätigten Eintrag darf ich mit meiner Wahl überschreiben.
    case "receive":
      return (
        isHeldByPerson(copy.zustand) &&
        (copy.isMine !== true || copy.isUnconfirmed === true)
      );
    case "completeness-check":
    case "condition":
    case "deinventorise":
      return canManageGames;
  }
}

/** Die verfügbaren Aktionen eines Exemplars in fester Reihenfolge. */
export function availableCopyActions(
  copy: CopyActionSubject,
  context: CopyActionContext,
  actions: readonly CopyActionKey[] = [
    ...AUFENTHALT_ACTIONS,
    ...VERWALTUNG_ACTIONS,
  ],
): CopyActionKey[] {
  return actions.filter((action) =>
    isCopyActionAvailable(action, copy, context),
  );
}
