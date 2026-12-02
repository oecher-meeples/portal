import type { GameZustand } from "@/lib/ludothek/holdings-lookup";

/** Deutsche Bezeichnung je `GameZustand` — die einzige Definition (Pille,
 * Bestands-Export). Wie ein Zustand aussieht (Farbe), steht in
 * `components/entities/game-zustand-pill.tsx`. */
export const ZUSTAND_LABELS: Record<GameZustand, string> = {
  frei: "Frei",
  "ausgeliehen-verfuegbar": "Ausgeliehen",
  "ausgeliehen-nicht-verfuegbar": "Ausgeliehen (nicht verfügbar)",
  wartung: "Wartung",
  ungeklaert: "Ungeklärt",
  "nicht-erfasst": "Nicht erfasst",
  privat: "Privatbesitz",
};
