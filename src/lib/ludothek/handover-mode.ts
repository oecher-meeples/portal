/**
 * Ausleihe oder nur Weitergabe (#852, ADR-0019) — die Wahl, die immer dann
 * nötig ist, wenn ein Spiel an eine Person geht. `loan` bucht eine Weitergabe
 * (neue Ausleihe), `pass` eine Rückgabe an die Person (keine Ausleihe).
 * Es gibt bewusst keine Vorauswahl.
 */
export const HANDOVER_MODES = ["loan", "pass"] as const;
export type HandoverMode = (typeof HANDOVER_MODES)[number];

export const HANDOVER_MODE_LABELS: Record<HandoverMode, string> = {
  loan: "Zum Ausleihen",
  pass: "Zur Weitergabe",
};

/** Erklärung, wenn eine andere Person das Spiel bekommt. */
export const GIVE_MODE_DESCRIPTIONS: Record<HandoverMode, string> = {
  loan: "Die Person leiht das Spiel aus. Es zählt als ihre Ausleihe.",
  pass: "Die Person reicht das Spiel nur weiter oder bringt es zurück. Keine Ausleihe.",
};

/** Erklärung, wenn ich das Spiel selbst bekomme. */
export const RECEIVE_MODE_DESCRIPTIONS: Record<HandoverMode, string> = {
  loan: "Du leihst das Spiel selbst aus. Es zählt als deine Ausleihe.",
  pass: "Du nimmst das Spiel nur an, um es weiterzugeben. Keine Ausleihe — abgeschlossen ist die Rückgabe erst, wenn es in einer Einheit liegt.",
};
