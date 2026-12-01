import type {
  BoardGameKind,
  BoardGameTrait,
  ExplainerExperienceLevel,
  LanguageDependence,
} from "@prisma/client";

/**
 * Reine Regeln für „Titel zusammenführen“ (#891), ohne Prisma — der Dialog
 * (#892) zeigt damit vor dem Zusammenführen, was passiert.
 */

/** Felder, bei denen zwei gefüllte, abweichende Werte eine Wahl erzwingen. */
export const MERGE_FIELDS = [
  "title",
  "secondaryTitle",
  "bggId",
  "kind",
  "minPlayers",
  "maxPlayers",
  "playTimeMinutes",
  "weight",
  "averageRating",
  "imageUrl",
  "description",
  "explainerVideoUrl",
  "languageDependence",
  "yearPublished",
  "notes",
] as const;
export type MergeField = (typeof MERGE_FIELDS)[number];

export const MERGE_FIELD_LABELS: Record<MergeField, string> = {
  title: "Titel",
  secondaryTitle: "Sekundärtitel",
  bggId: "BGG-ID",
  kind: "Art",
  minPlayers: "Spieler von",
  maxPlayers: "Spieler bis",
  playTimeMinutes: "Spieldauer (Min.)",
  weight: "Komplexität",
  averageRating: "BGG-Bewertung",
  imageUrl: "Bild",
  description: "Beschreibung",
  explainerVideoUrl: "Erklärvideo",
  languageDependence: "Sprachabhängigkeit",
  yearPublished: "Erscheinungsjahr",
  notes: "Hinweis",
};

export type MergeFieldValues = {
  title: string;
  secondaryTitle: string | null;
  bggId: number | null;
  kind: BoardGameKind;
  minPlayers: number | null;
  maxPlayers: number | null;
  playTimeMinutes: number | null;
  weight: number | null;
  averageRating: number | null;
  imageUrl: string | null;
  description: string | null;
  explainerVideoUrl: string | null;
  languageDependence: LanguageDependence | null;
  yearPublished: number | null;
  notes: string | null;
};

/** Alles, was beim Zusammenführen aus den beiden Titeln entsteht. */
export type MergeTitleRecord = MergeFieldValues & {
  id: string;
  traits: BoardGameTrait[];
  explainerWanted: boolean;
  loanCount: number;
  lastLoanedAt: Date | null;
  loansByWeekday: number[];
};

export type MergeFieldValue = MergeFieldValues[MergeField];

export type MergeFieldConflict = {
  field: MergeField;
  survivor: MergeFieldValue;
  dropped: MergeFieldValue;
};

/** `survivor` = Wert des verbleibenden Titels, `dropped` = der des anderen. */
export type MergeFieldChoice = "survivor" | "dropped";
export type MergeFieldChoices = Partial<Record<MergeField, MergeFieldChoice>>;

/**
 * Welcher Titel bleibt (nicht frei wählbar): der mit mehr Vereinsexemplaren
 * mit Inventarnummer, archivierte eingeschlossen. Bei Gleichstand — auch wenn
 * keiner eines hat — der Titel, von dem aus zusammengeführt wird.
 */
export function pickSurvivor(
  opened: { id: string; inventoriedCopyCount: number },
  other: { id: string; inventoriedCopyCount: number },
) {
  return other.inventoriedCopyCount > opened.inventoriedCopyCount
    ? { survivorId: other.id, droppedId: opened.id }
    : { survivorId: opened.id, droppedId: other.id };
}

function isEmpty(value: MergeFieldValue) {
  return value === null || (typeof value === "string" && !value.trim());
}

/** Leere Werte werden vom anderen Titel gefüllt, gleiche übernommen; zwei
 * gefüllte, abweichende Werte sind ein Konflikt. `kind` hat keinen leeren
 * Wert, ein Unterschied ist dort immer ein Konflikt. */
export function planFieldMerge(
  survivor: MergeFieldValues,
  dropped: MergeFieldValues,
) {
  const autoFilled: MergeField[] = [];
  const conflicts: MergeFieldConflict[] = [];
  for (const field of MERGE_FIELDS) {
    const a = survivor[field];
    const b = dropped[field];
    if (a === b || isEmpty(b)) continue;
    if (isEmpty(a)) {
      autoFilled.push(field);
      continue;
    }
    conflicts.push({ field, survivor: a, dropped: b });
  }
  return { autoFilled, conflicts };
}

/** Feldwerte des verbleibenden Titels nach dem Zusammenführen — `missing`,
 * solange ein Konflikt nicht entschieden ist. */
export function resolveMergedFields(
  survivor: MergeFieldValues,
  dropped: MergeFieldValues,
  choices: MergeFieldChoices,
): { values: MergeFieldValues } | { missing: MergeField[] } {
  const { autoFilled, conflicts } = planFieldMerge(survivor, dropped);
  const missing = conflicts
    .filter(({ field }) => !choices[field])
    .map(({ field }) => field);
  if (missing.length > 0) return { missing };

  // Nur die Feldwerte, auch wenn ein ganzer Datensatz hereinkommt.
  const values = Object.fromEntries(
    MERGE_FIELDS.map((field) => [field, survivor[field]]),
  ) as Record<MergeField, MergeFieldValue>;
  for (const field of autoFilled) values[field] = dropped[field];
  for (const { field } of conflicts) {
    if (choices[field] === "dropped") values[field] = dropped[field];
  }
  return { values: values as MergeFieldValues };
}

/** Ausleihstatistik summiert, „Erklärer gesucht“ ODER-verknüpft, Traits vereinigt. */
export function mergeTitleCounters(
  survivor: MergeTitleRecord,
  dropped: MergeTitleRecord,
) {
  const lastLoanedAt =
    [survivor.lastLoanedAt, dropped.lastLoanedAt]
      .filter((date): date is Date => date !== null)
      .sort((a, b) => b.getTime() - a.getTime())[0] ?? null;
  return {
    loanCount: survivor.loanCount + dropped.loanCount,
    loansByWeekday: survivor.loansByWeekday.map(
      (count, index) => count + (dropped.loansByWeekday[index] ?? 0),
    ),
    lastLoanedAt,
    explainerWanted: survivor.explainerWanted || dropped.explainerWanted,
    traits: [...new Set([...survivor.traits, ...dropped.traits])],
  };
}

/** Namen beider Titel, die nach dem Zusammenführen weder Haupt- noch
 * Sekundärtitel sind — sie bleiben als alternative Namen erhalten. */
export function leftoverTitleNames(
  survivor: MergeFieldValues,
  dropped: MergeFieldValues,
  merged: MergeFieldValues,
) {
  const kept = new Set(
    [merged.title, merged.secondaryTitle].map((name) =>
      (name ?? "").trim().toLowerCase(),
    ),
  );
  return [
    survivor.title,
    survivor.secondaryTitle,
    dropped.title,
    dropped.secondaryTitle,
  ].filter(
    (name): name is string =>
      !!name?.trim() && !kept.has(name.trim().toLowerCase()),
  );
}

const EXPLAINER_LEVEL_RANK: Record<ExplainerExperienceLevel, number> = {
  WITH_MANUAL: 0,
  WITHOUT_MANUAL: 1,
  BY_HEART: 2,
};

export function higherExplainerLevel(
  a: ExplainerExperienceLevel,
  b: ExplainerExperienceLevel,
) {
  return EXPLAINER_LEVEL_RANK[b] > EXPLAINER_LEVEL_RANK[a] ? b : a;
}
