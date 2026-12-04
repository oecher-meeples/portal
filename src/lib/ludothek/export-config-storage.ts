/* Eingaben einer Export-Konfiguration prüfen und im Browser speichern —
 * geteilt von Bestands-Export (#905) und Korrekturen-Export (#1025). */
import type { ExportSortEntry } from "@/lib/ludothek/export-table";

/** Personen und Aufbewahrungseinheiten des Standortfilters. */
export type ExportStandort = { memberIds: string[]; unitIds: string[] };

const MAX_IDS = 200;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function pickAllowed<T extends string>(
  value: unknown,
  allowed: readonly T[],
): T[] | null {
  if (!Array.isArray(value)) return null;
  return [...new Set(value)].filter((item): item is T =>
    allowed.includes(item as T),
  );
}

function pickIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value)]
    .filter((id): id is string => typeof id === "string" && id.length > 0)
    .slice(0, MAX_IDS);
}

export function pickStandort(value: unknown): ExportStandort {
  const standort = isRecord(value) ? value : {};
  return {
    memberIds: pickIds(standort.memberIds),
    unitIds: pickIds(standort.unitIds),
  };
}

/** Nur Sortierungen auf gewählte Spalten, jede Spalte höchstens einmal. */
export function pickSort<K extends string>(
  value: unknown,
  columns: readonly K[],
): ExportSortEntry<K>[] {
  const sort: ExportSortEntry<K>[] = [];
  if (!Array.isArray(value)) return sort;
  for (const entry of value) {
    if (!isRecord(entry)) continue;
    const key = entry.key as K;
    const valid =
      columns.includes(key) &&
      (entry.dir === "asc" || entry.dir === "desc") &&
      !sort.some((existing) => existing.key === key);
    if (valid) sort.push({ key, dir: entry.dir as "asc" | "desc" });
  }
  return sort;
}

/** Auf diesem Gerät gespeicherte Konfiguration, sonst der Standard. Defekter
 * oder unbrauchbarer Wert und gesperrter Speicher fallen still auf den
 * Standard zurück. Nur im Browser aufrufen. */
export function readStoredConfig<C>(
  storageKey: string,
  normalize: (input: unknown) => C,
  fallback: () => C,
  isUsable: (config: C) => boolean,
): C {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return fallback();
    const config = normalize(JSON.parse(raw));
    return isUsable(config) ? config : fallback();
  } catch {
    return fallback();
  }
}

export function storeConfig(storageKey: string, config: unknown): void {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(config));
  } catch {
    // Privater Modus o. Ä.: der Export selbst funktioniert trotzdem.
  }
}
