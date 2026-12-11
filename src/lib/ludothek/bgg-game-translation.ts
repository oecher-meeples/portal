import "server-only";
import type { BggGameData } from "@/lib/bgg/client";
import { translateToGerman } from "@/lib/bgg/translate";
import { resolveBggTagLabels } from "@/lib/ludothek/taxonomy/tags";
import { prisma } from "@/lib/utils/prisma";

/**
 * Übersetzt die BGG-Rohdaten ins Deutsche (#184), bevor der Titel überhaupt
 * angelegt werden kann — ein eigener Schritt nach `fetchBggGame()`, nicht in
 * `mapItem()` verdrahtet, damit die englischen BGG-Fixtures/-Tests
 * unverändert bleiben. Mechaniken/Kategorien bekommen ihre deutschen
 * Anzeigenamen aus dem Tag-Register (`resolveBggTagLabels`), die
 * Beschreibung über die Translate-API. Schlägt die Übersetzung fehl (z. B.
 * Dienst nicht erreichbar), bleibt der
 * englische Original-Text stehen statt die Beschreibung leer zu lassen —
 * so geht beim Import nichts verloren, der Admin übersetzt später über den
 * "Übersetzen"-Button im Titel-Editor (`translateDescription()` in `board-games-bgg-import.ts`).
 *
 * Bewusst ohne `"use server"` (#1160): als exportierte Server Action wäre die
 * Übersetzung ohne Anmeldung aufrufbar, und der Sammlungs-Import braucht sie
 * auch ohne Session.
 */
export async function translateBggGameData(
  data: BggGameData,
): Promise<{ data: BggGameData; descriptionTranslationFailed: boolean }> {
  const { mechanics, categories } = await resolveBggTagLabels(prisma, data);

  if (!data.description) {
    return {
      data: { ...data, mechanics, categories },
      descriptionTranslationFailed: false,
    };
  }

  try {
    const description = await translateToGerman(data.description);
    return {
      data: { ...data, description, mechanics, categories },
      descriptionTranslationFailed: false,
    };
  } catch (error) {
    console.warn(
      "Übersetzung fehlgeschlagen — Beschreibung bleibt vorerst auf Englisch.",
      error,
    );
    return {
      data: { ...data, mechanics, categories },
      descriptionTranslationFailed: true,
    };
  }
}
