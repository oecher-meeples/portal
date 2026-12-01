import type { ScannedGameCopy } from "@/lib/ludothek/holdings-lookup";
import type {
  ReceiveDecision,
  TransferDecision,
} from "@/lib/ludothek/scanner-dispatch";

/**
 * Modi der Scanner-Seite `/scan` (Epic #536). Der Modus steht in der URL
 * (`?modus=<wert>`), ohne Parameter ist es der Einzel-Scan. Ein fehlender,
 * ungültiger oder nicht erlaubter Modus fällt still auf den Einzel-Scan
 * zurück — kein `localStorage`.
 */
export const SCANNER_PAGE_MODES = [
  "einzel",
  "erhalten",
  "uebergeben",
  "kontrollieren",
  "markieren",
] as const;
export type ScannerPageMode = (typeof SCANNER_PAGE_MODES)[number];

export const SCANNER_PAGE_MODE_LABELS: Record<ScannerPageMode, string> = {
  erhalten: "Erhalten",
  uebergeben: "Übergeben",
  einzel: "Einzel-Scan",
  markieren: "Kontrolle anfordern",
  // Früher „Prüfbogen" (#563).
  kontrollieren: "Kontrollieren",
};

/** Erklärung je Modus (#853): wann eine Ausleihe entsteht. */
export const SCANNER_PAGE_MODE_DESCRIPTIONS: Record<ScannerPageMode, string> = {
  einzel:
    "Ein Spiel oder eine Einheit scannen und die Aktion wählen. Ob eine Ausleihe entsteht, steht an jeder Aktion.",
  erhalten:
    "Spiele nacheinander annehmen. Aus einer Einheit ist es deine Ausleihe, von einer Person entscheidet deine Wahl.",
  uebergeben:
    "Erst Ziel, dann Spiele. An eine Person entscheidet die Wahl, an extern ist es eine Ausleihe, in eine Einheit keine.",
  markieren:
    "Spiele zur Prüfung auf Vollständigkeit markieren. Keine Ausleihe.",
  kontrollieren: "Prüfbogen für gescannte Spiele ausfüllen. Keine Ausleihe.",
};

/** Weitere Buttons der Scanner-Seite, die etwas buchen oder umstellen. */
export const SCAN_ACTION_DESCRIPTIONS = {
  fillUnit:
    "Wechselt in „Übergeben“ mit dieser Einheit als Ziel. Einlagern ist keine Ausleihe.",
  transferAll:
    "Bucht alle Spiele der gescannten Einheit an das aktuelle Ziel. Ob es Ausleihen sind, hängt vom Ziel und deiner Wahl ab.",
  switchTarget: "Ab jetzt gilt das neue Ziel. Es wird noch nichts gebucht.",
  changeTarget: "Verwirft das Ziel. Es wird nichts gebucht.",
  pickTarget:
    "Ziel aus Listen wählen statt scannen. Es wird noch nichts gebucht.",
  nestUnit: "Stellt die gescannte Einheit in die Ziel-Einheit. Keine Ausleihe.",
  external:
    "Folgende Spiele gehen an die genannte externe Person. Die Ausleihe läuft auf das Sammelkonto.",
  checkComplete: "Speichert die Kontrolle als vollständig. Keine Ausleihe.",
  checkDefect:
    "Mangel erfassen. Nur „Nicht spielbar“ setzt das Spiel in Wartung. Keine Ausleihe.",
  pickCheck: "Öffnet den Prüfbogen für dieses Spiel. Keine Ausleihe.",
} as const;

const GAMES_MANAGE_ONLY: ReadonlySet<ScannerPageMode> = new Set([
  "markieren",
  "kontrollieren",
]);

const DEFAULT_MODE: ScannerPageMode = "einzel";

/** Die Modi, die diese Person wählen darf — in Anzeige-Reihenfolge. */
export function scannerModesFor(canManageGames: boolean): ScannerPageMode[] {
  return SCANNER_PAGE_MODES.filter(
    (mode) => canManageGames || !GAMES_MANAGE_ONLY.has(mode),
  );
}

/** `searchParams.modus` → erlaubter Modus, sonst still der Einzel-Scan. */
export function parseScannerMode(
  raw: string | string[] | undefined,
  canManageGames: boolean,
): ScannerPageMode {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return (
    scannerModesFor(canManageGames).find((mode) => mode === value) ??
    DEFAULT_MODE
  );
}

/** URL eines Modus — der Einzel-Scan ist `/scan` ohne Parameter.
 * `ziel` (Einheiten-Id) belegt das Ziel im Modus „Übergeben" vor (#539). */
export function scannerModeHref(
  mode: ScannerPageMode,
  ziel?: string | null,
): string {
  if (mode === DEFAULT_MODE) return "/scan";
  const zielParam =
    mode === "uebergeben" && ziel ? `&ziel=${encodeURIComponent(ziel)}` : "";
  return `/scan?modus=${mode}${zielParam}`;
}

/** `searchParams.ziel` → vorbelegte Einheiten-Id, nur im Modus „Übergeben". */
export function parseScannerTargetUnit(
  mode: ScannerPageMode,
  raw: string | string[] | undefined,
): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return mode === "uebergeben" && value ? value : null;
}

/** „1 Spiel" / „N Spiele" — für die Serien-Zähler. */
export function spieleCount(count: number) {
  return `${count} ${count === 1 ? "Spiel" : "Spiele"}`;
}

/** Log-Text je Ergebnis im Modus „Erhalten". */
export const RECEIVE_OUTCOME_LABELS: Record<ReceiveDecision, string> = {
  borrow: "ausgeliehen",
  "from-unit":
    "nicht gebucht — liegt in einer Einheit, dort gibt es nur Ausleihen",
  handover: "ausgeliehen",
  "take-back": "zur Weitergabe übernommen",
  "take-over-return": "als Ausleihe übernommen",
  confirm: "bestätigt",
  override: "mit deiner Wahl bestätigt",
  "already-mine": "hast du schon",
};

/** Log-Text je Ergebnis im Modus „Übergeben" (ohne Ziel/Bestätigung). */
export const TRANSFER_OUTCOME_LABELS: Record<TransferDecision, string> = {
  "return-to-unit": "zurückgelegt",
  relocate: "umgelagert",
  "already-there": "liegt schon dort",
  handover: "weitergegeben",
  "return-to-person": "zurückgegeben",
  external: "weitergegeben",
};

export type CopyChoice = {
  id: string;
  title: string;
  inventoryNumber: number | null;
  boardGameSlug: string;
  needsCompletenessCheck: boolean;
};

type ChoosableCopy = Pick<
  ScannedGameCopy,
  "id" | "condition" | "inventoryNumber" | "needsCompletenessCheck"
> & { boardGame: { title: string; slug: string } };

/** Exemplar-Auswahl bei mehrdeutiger EAN: Titel samt Zustand. */
export function toCopyChoices(games: ChoosableCopy[]): CopyChoice[] {
  return games.map((game) => ({
    id: game.id,
    title: game.condition
      ? `${game.boardGame.title} (${game.condition})`
      : game.boardGame.title,
    inventoryNumber: game.inventoryNumber,
    boardGameSlug: game.boardGame.slug,
    needsCompletenessCheck: game.needsCompletenessCheck,
  }));
}
