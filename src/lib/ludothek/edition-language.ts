/** BGG-Sprachname (`link type="language"`) → ISO-3166-Ländercode der Flagge. */
const COUNTRY_BY_BGG_LANGUAGE: Record<string, string> = {
  english: "GB",
  french: "FR",
  italian: "IT",
  spanish: "ES",
  catalan: "ES",
  portuguese: "PT",
  dutch: "NL",
  polish: "PL",
  czech: "CZ",
  slovak: "SK",
  hungarian: "HU",
  romanian: "RO",
  bulgarian: "BG",
  russian: "RU",
  ukrainian: "UA",
  swedish: "SE",
  danish: "DK",
  norwegian: "NO",
  finnish: "FI",
  greek: "GR",
  turkish: "TR",
  chinese: "CN",
  japanese: "JP",
  korean: "KR",
  croatian: "HR",
  serbian: "RS",
  slovenian: "SI",
  lithuanian: "LT",
  latvian: "LV",
  estonian: "EE",
  hebrew: "IL",
  thai: "TH",
  vietnamese: "VN",
};

function isGerman(language: string): boolean {
  return /german|deutsch/i.test(language);
}

/** Die gewählte „Angezeigte Sprache“ (#1063) — nur gültig, solange die
 * Edition mehrere Sprachen hat und die Wahl eine davon ist. */
export function normaliseDisplayLanguage(
  choice: string | null | undefined,
  languages: string[],
): string | null {
  return choice && languages.length > 1 && languages.includes(choice)
    ? choice
    : null;
}

/** Eine Wahl für alle Exemplare eines Titels: Deutsch gewinnt, sonst die
 * erste. Ein Exemplar ohne Wahl zählt mit, wenn seine Edition Deutsch enthält.
 * `null`, solange nirgends gewählt wurde. */
export function groupDisplayLanguage(
  copies: { displayLanguage?: string | null; editionLanguages?: string[] }[],
): string | null {
  const choices = copies.map((copy) =>
    normaliseDisplayLanguage(copy.displayLanguage, copy.editionLanguages ?? []),
  );
  if (choices.every((choice) => choice === null)) return null;
  const effective = copies.flatMap((copy, index) => {
    const language = choices[index] ?? copy.editionLanguages?.find(isGerman);
    return language ? [language] : [];
  });
  return effective.find(isGerman) ?? effective[0];
}

/** Ländercode der Flagge hinter dem Titel — nur für Editionen, die nicht
 * deutsch sind. Eine gültige `displayLanguage` entscheidet allein. `null` bei
 * deutscher oder unbekannter Edition und bei Sprachen ohne Zuordnung: lieber
 * keine Flagge als eine falsche. */
export function editionFlagCountry(
  languages: string[],
  displayLanguage?: string | null,
): string | null {
  const choice = normaliseDisplayLanguage(displayLanguage, languages);
  const candidates = choice ? [choice] : languages;
  if (candidates.some(isGerman)) return null;
  for (const language of candidates) {
    const country = COUNTRY_BY_BGG_LANGUAGE[language.trim().toLowerCase()];
    if (country) return country;
  }
  return null;
}
