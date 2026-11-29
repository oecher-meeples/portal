export const MAX_LANGUAGE_NAME_LENGTH = 40;

/** Trim + Mehrfach-Leerzeichen zusammenfassen — Grundlage jeder Eingabe, damit
 * „ englisch“ und „Englisch“ nicht als zwei Sprachen enden. */
export function normalizeLanguageName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}
