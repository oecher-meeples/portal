import type { RuleBookLanguage } from "@prisma/client";
import { EVENT_LOAN_BUTTON_LABELS } from "@/lib/events/event-loan-button";
import type { GameZustand } from "@/lib/ludothek/holdings-lookup";

/**
 * Welche Aktion an einem Exemplar gerade Sinn ergibt (#548, #849) — die eine
 * Regel für jedes ⋮-Menü und die Quick-Actions, samt Beschriftung und
 * Beschreibung. Die Server Actions prüfen weiterhin selbst; das hier blendet
 * nur aus, was ohnehin scheitern würde oder fachlich unsinnig ist.
 */

export type CopyActionKey =
  | "borrow"
  | "lend-member"
  | "give"
  | "give-external"
  | "receive"
  | "store"
  | "relocate"
  | "event-issue"
  | "event-return"
  | "event-add"
  | "event-remove"
  | "check-request"
  | "check-record"
  | "condition"
  | "swap-inventory-number"
  | "deinventorise"
  | "delete";

export const COPY_ACTION_LABELS: Record<CopyActionKey, string> = {
  borrow: "Ausleihen",
  "lend-member": "An Vereinsmitglied ausgeben",
  give: "Weitergeben",
  "give-external": "An extern weitergegeben",
  receive: "Erhalten",
  store: "Einlagern",
  relocate: "Umlagern",
  "event-issue": EVENT_LOAN_BUTTON_LABELS.issue,
  "event-return": EVENT_LOAN_BUTTON_LABELS.return,
  "event-add": "Zum Event hinzufügen",
  "event-remove": "Vom Event entfernen",
  "check-request": "Prüfung anfordern",
  "check-record": "Kontrolle eintragen",
  condition: "Exemplar bearbeiten",
  "swap-inventory-number": "Inventarnummer tauschen",
  deinventorise: "Deinventarisieren",
  delete: "Exemplar löschen",
};

/** Wirkung und Folge je Aktion — Tooltip am Desktop, Text unter dem
 * Menüeintrag auf dem Handy, Erklärung in `/scan` (#853). Jede sagt, ob eine
 * Ausleihe entsteht und für wen. */
export const COPY_ACTION_DESCRIPTIONS: Record<CopyActionKey, string> = {
  borrow: "Du leihst das Spiel aus. Es zählt als deine Ausleihe.",
  "lend-member":
    "Ausgabe aus dem Bestand an ein Vereinsmitglied. Es zählt als dessen Ausleihe.",
  give: "Du gibst das Spiel an eine Person. Du wählst, ob sie es ausleiht.",
  "give-external":
    "An eine Person ohne Portal. Die Ausleihe läuft auf das Sammelkonto, der Name wird notiert.",
  receive: "Du bekommst das Spiel. Du wählst, ob du es ausleihst.",
  store:
    "Das Spiel kommt in eine Einheit, damit ist die Rückgabe abgeschlossen. Keine Ausleihe.",
  relocate: "Das Spiel wechselt die Einheit. Keine Ausleihe.",
  "event-issue": "Herausgabe an einen Gast beim Event. Keine Vereinsausleihe.",
  "event-return": "Das Exemplar kommt von einem Gast zurück.",
  "event-add": "Das Spiel kommt in eine Einheit des Events. Keine Ausleihe.",
  "event-remove":
    "Das Spiel verlässt das Event und kommt in eine andere Einheit. Keine Ausleihe.",
  "check-request":
    "Markiert das Exemplar zur Prüfung auf Vollständigkeit. Keine Ausleihe.",
  "check-record": "Prüfung ist offen: Prüfbogen ausfüllen. Keine Ausleihe.",
  condition: "Zustand, Regelheft, Inventarnummer und weitere Angaben ändern.",
  "swap-inventory-number":
    "Tauscht die Nummern zweier falsch beklebter Exemplare. Nur für Admins.",
  deinventorise: "Nimmt das Exemplar dauerhaft aus dem Bestand.",
  delete:
    "Notfall: löscht das Exemplar samt Historie unwiderruflich. Nur für Admins.",
};

/** „Bestätigen" ist keine Menü-Aktion, braucht aber dieselbe Erklärung. */
export const CONFIRM_HOLDING_DESCRIPTION =
  "Bestätigt den bestehenden Aufenthalt unverändert. Keine neue Ausleihe.";

/** Aufenthalts- und Prüf-Aktionen — für Meeples mit `ludothek:borrow`
 * (`lend-member` nur mit `games:manage`). */
export const AUFENTHALT_ACTIONS = [
  "borrow",
  "lend-member",
  "receive",
  "give",
  "give-external",
  "store",
  "relocate",
  "event-issue",
  "event-return",
  "event-add",
  "event-remove",
  "check-request",
  "check-record",
] as const satisfies readonly CopyActionKey[];

/** Verwaltungs-Aktionen — nur mit `games:manage`; „Exemplar löschen“ (#796) und
 * „Inventarnummer tauschen“ (#1064) zusätzlich mit `admin:access`. */
export const VERWALTUNG_ACTIONS = [
  "condition",
  "swap-inventory-number",
  "deinventorise",
  "delete",
] as const satisfies readonly CopyActionKey[];

export type CopyActionSubject = {
  zustand: GameZustand;
  /** Ob die aktuelle Session das Exemplar gerade hält (#128). */
  isMine: boolean;
  /** Der offene Aufenthalt bei einer Person ist noch unbestätigt. */
  isUnconfirmed: boolean;
  /** Liegt nur „zur Weitergabe" bei der Person, ohne Ausleihe (#852). */
  isPassOnly: boolean;
  /** Eine Prüfung ist offen (#850). */
  needsCheck: boolean;
  /** Ohne Nummer gibt es nichts zu tauschen (#1064). */
  inventoryNumber?: number | null;
  /** Bezug zum aktuellen Event (#1045) — fehlt ohne Event oder Recht. */
  event?: CopyEventState | null;
};

export type CopyEventState = {
  eventId: string;
  title: string;
  /** Liegt in der Event-Einheit oder darunter. */
  inEvent: boolean;
  /** Offene Event-Leihe. */
  onLoan: boolean;
  /** Herausgeben/Zurücknehmen: Verleih-Recht und das Event läuft. */
  canLoan: boolean;
  /** Hinzufügen/Entfernen rund um das Event. */
  canMove: boolean;
};

const EVENT_ACTIONS = [
  "event-issue",
  "event-return",
  "event-add",
  "event-remove",
] as const satisfies readonly CopyActionKey[];

type EventActionKey = (typeof EVENT_ACTIONS)[number];

function isEventAction(action: CopyActionKey): action is EventActionKey {
  return (EVENT_ACTIONS as readonly CopyActionKey[]).includes(action);
}

/** Beschriftung am konkreten Exemplar — „Hinzufügen“ nennt das Event (#1045). */
export function copyActionLabel(
  action: CopyActionKey,
  copy?: Pick<CopyActionSubject, "event">,
) {
  return action === "event-add" && copy?.event
    ? `Zum Event „${copy.event.title}“ hinzufügen`
    : COPY_ACTION_LABELS[action];
}

function isEventActionAvailable(
  action: EventActionKey,
  { event, zustand }: CopyActionSubject,
) {
  if (!event) return false;
  // Zurücknehmen bleibt auch bei ungeklärten Exemplaren möglich.
  if (action === "event-return") return event.canLoan && event.onLoan;
  // Mit offener Leihe erst zurücknehmen.
  if (zustand === "ungeklaert" || event.onLoan) return false;
  if (action === "event-issue") return event.canLoan && event.inEvent;
  return event.canMove && event.inEvent === (action === "event-remove");
}

export type CopyActionContext = {
  /** `ludothek:borrow` */
  canBorrow: boolean;
  /** `games:manage` */
  canManageGames: boolean;
  /** `admin:access` — Voraussetzung der Notfall-Löschung (#796). */
  canAdmin?: boolean;
};

/** Alles, was Menü, Quick-Actions und deren Dialoge über ein Exemplar
 * brauchen — gebaut nur in `copy-action-data.ts`. */
export type GameActionsCopy = CopyActionSubject & {
  id: string;
  locationChain: string;
  condition: string | null;
  ruleBookLanguages: RuleBookLanguage[];
  /** Inventarnummer des Exemplars (#270, ganzzahlig seit #543). */
  inventoryNumber: number | null;
  /** Edition (BGG-Version) — Vorbelegung im Exemplar-Editor. */
  versionId: string | null;
  displayLanguage: string | null;
  /** Wert in Cent und „Erhalten am" (`JJJJ-MM-TT`), #615 — nur mit
   * `games:manage` gefüllt. */
  valueCents: number | null;
  acquiredOn: string | null;
};

function isHeldByPerson(zustand: GameZustand): boolean {
  return (
    zustand === "ausgeliehen-verfuegbar" ||
    zustand === "ausgeliehen-nicht-verfuegbar"
  );
}

/** Liegt verfügbar in einer Einheit (inkl. „Unsortiert") — Voraussetzung
 * fürs Ausleihen (`borrowGame` braucht eine Einheit als Ausgangspunkt). */
function isInUnitAndFree(zustand: GameZustand): boolean {
  return zustand === "frei" || zustand === "nicht-erfasst";
}

export function isCopyActionAvailable(
  action: CopyActionKey,
  copy: CopyActionSubject,
  { canBorrow, canManageGames, canAdmin = false }: CopyActionContext,
): boolean {
  // Privatbesitz hat kein echtes `GameCopy` dahinter — keine Aktionen.
  if (copy.zustand === "privat") return false;
  if (action === "condition" || action === "deinventorise") {
    return canManageGames;
  }
  if (action === "delete") return canManageGames && canAdmin;
  if (action === "swap-inventory-number") {
    return canManageGames && canAdmin && copy.inventoryNumber != null;
  }
  // Event-Aktionen haben eigene Rechte, unabhängig von `ludothek:borrow`.
  if (isEventAction(action)) return isEventActionAvailable(action, copy);
  if (action === "lend-member") {
    return canManageGames && isInUnitAndFree(copy.zustand);
  }
  if (!canBorrow) return false;
  // #856: ungeklärt — buchen kann nur der Spielewart über den Klärungsfall.
  if (copy.zustand === "ungeklaert") {
    return action === "check-request"
      ? !copy.needsCheck
      : action === "check-record" && copy.needsCheck;
  }
  const held = isHeldByPerson(copy.zustand);

  switch (action) {
    // #852: auch wenn das Spiel schon bestätigt „zur Weitergabe" bei mir
    // liegt — dann als zusätzliche Buchung.
    case "borrow":
      return (
        isInUnitAndFree(copy.zustand) ||
        (held && copy.isMine && copy.isPassOnly && !copy.isUnconfirmed)
      );
    // Weitergeben setzt eine haltende Person voraus (#405); ein normaler
    // Meeple nur eigene Exemplare, `games:manage` jedes (#274/#290).
    case "give":
    case "give-external":
      return held && (canManageGames || copy.isMine);
    // #852: bekommen kann ich nur, was nicht schon bestätigt bei mir liegt;
    // einen unbestätigten Eintrag darf ich mit meiner Wahl überschreiben.
    case "receive":
      return held && (!copy.isMine || copy.isUnconfirmed);
    case "store":
      return held;
    // Umlagern geht von einer Einheit aus — auch ein Exemplar in Wartung.
    case "relocate":
      return !held;
    // Ein Button, zwei Zustände (#850).
    case "check-request":
      return !copy.needsCheck;
    case "check-record":
      return copy.needsCheck;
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
