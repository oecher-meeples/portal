/** Die Merkmale, nach denen sich die Versionsauswahl filtern lässt (#1060). */
export type FilterableEdition = { languages: string[]; publishers: string[] };

export type EditionFilter = { language: string; publisher: string };

export const NO_EDITION_FILTER: EditionFilter = { language: "", publisher: "" };

export function matchesEditionFilter(
  edition: FilterableEdition,
  filter: EditionFilter,
): boolean {
  return (
    (!filter.language || edition.languages.includes(filter.language)) &&
    (!filter.publisher || edition.publishers.includes(filter.publisher))
  );
}

function distinct(values: string[]): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b, "de"));
}

/** Wählbare Filterwerte: Jede Liste richtet sich nach dem jeweils anderen
 * Filter, so entsteht keine Kombination ohne Treffer. */
export function editionFilterOptions(
  editions: FilterableEdition[],
  filter: EditionFilter,
) {
  const matching = (partial: Partial<EditionFilter>) =>
    editions.filter((edition) =>
      matchesEditionFilter(edition, { ...NO_EDITION_FILTER, ...partial }),
    );
  return {
    languages: distinct(
      matching({ publisher: filter.publisher }).flatMap((e) => e.languages),
    ),
    publishers: distinct(
      matching({ language: filter.language }).flatMap((e) => e.publishers),
    ),
  };
}
