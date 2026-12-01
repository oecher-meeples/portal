import { isValidEan, normaliseEan } from "@/lib/inventory/ean";
import { parseBggId } from "@/lib/ludothek/bgg-id";

/** Die beiden Werte eines Titels, die es nur einmal geben darf. Ohne Prisma,
 * damit auch Client-Komponenten sie nutzen können. */
export type TitleConflictField = "bggId" | "ean";

export const TITLE_CONFLICT_FIELD_LABELS: Record<TitleConflictField, string> = {
  bggId: "BGG-ID",
  ean: "EAN",
};

export function isValidTitleConflictValue(
  field: TitleConflictField,
  value: string,
) {
  return field === "bggId"
    ? parseBggId(value) !== null
    : isValidEan(normaliseEan(value));
}
