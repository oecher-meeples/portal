/** URL-Zustand der Tabs von `/lfg` (#929) — reine Logik, auch aus
 * Server-Komponenten aufrufbar (nicht in einer `"use client"`-Datei, #959). */

export type LfgTab = "gesuche" | "wunsch";

export function parseLfgTab(value: string | string[] | undefined): LfgTab {
  return value === "wunsch" ? "wunsch" : "gesuche";
}
