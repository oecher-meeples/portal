/** Zahlen der Dashboard-Card „Meine Spiele“ (#927): importierte Spiele und
 * davon „for trade“ (unabhängig von der Freigabe). Reine Funktion ohne
 * Server-Abhängigkeiten, damit Client-Komponenten sie importieren dürfen. */
export function summarisePrivateCollection(entries: { forTrade: boolean }[]): {
  importedCount: number;
  forTradeCount: number;
} {
  return {
    importedCount: entries.length,
    forTradeCount: entries.filter((entry) => entry.forTrade).length,
  };
}
