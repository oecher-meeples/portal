export class TranslationApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "TranslationApiError";
    this.status = status;
  }
}

const DEFAULT_API_URL = "https://translate.rodnoc.it";
// Nur ein Sicherheitsnetz für einen hängenden Dienst: rund 6.700 Zeichen
// brauchen etwa 25 s.
const TRANSLATE_TIMEOUT_MS = 120_000;

/**
 * Übersetzt englischen Fließtext (die BGG-Beschreibung) ins Deutsche über
 * unsere LibreTranslate-Instanz ohne Mengenlimit (#1166). Der
 * Produktivserver ist dort per IP freigegeben; alle anderen brauchen HTTP
 * Basic Auth (`TRANSLATE_API_USER`/`TRANSLATE_API_PASSWORD`). Ein
 * LibreTranslate-`api_key` ist nicht nötig.
 *
 * Mechaniken/Kategorien sind kurze Fachbegriffe und bekommen ihre deutschen
 * Anzeigenamen aus dem Tag-Register (`Tag.displayName`), nicht über eine
 * Live-Übersetzung.
 */
export async function translateToGerman(text: string): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed) return text;

  const baseUrl = process.env.TRANSLATE_API_URL || DEFAULT_API_URL;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const user = process.env.TRANSLATE_API_USER;
  const password = process.env.TRANSLATE_API_PASSWORD;
  if (user && password) {
    const credentials = Buffer.from(`${user}:${password}`).toString("base64");
    headers.Authorization = `Basic ${credentials}`;
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/translate`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        q: trimmed,
        source: "en",
        target: "de",
        format: "text",
      }),
      signal: AbortSignal.timeout(TRANSLATE_TIMEOUT_MS),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new TranslationApiError(
        "Die Anfrage an den Übersetzungsdienst hat zu lange gedauert.",
      );
    }
    throw error;
  }

  if (!response.ok) {
    throw new TranslationApiError(
      `Übersetzungs-API-Anfrage fehlgeschlagen (${response.status}).`,
      response.status,
    );
  }

  const json = (await response.json()) as { translatedText?: string };
  if (!json.translatedText) {
    throw new TranslationApiError(
      "Der Übersetzungsdienst hat keine Übersetzung geliefert.",
    );
  }

  return json.translatedText;
}
