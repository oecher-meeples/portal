/* Testdaten der Seite „Korrekturen“ — von Logik- und Komponententests geteilt. */
import type {
  CorrectionCopy,
  CorrectionRow,
} from "@/lib/ludothek/title-corrections";

export function correctionCopy(
  overrides: Partial<CorrectionCopy> = {},
): CorrectionCopy {
  return {
    id: "copy-1",
    inventoryNumber: 7,
    displayLanguage: null,
    versionId: "version-1",
    ruleBookLanguages: ["DE"],
    condition: null,
    valueCents: null,
    acquiredOn: null,
    ...overrides,
  };
}

/** Standard: ein vollständig gepflegter Titel mit einem Vereinsexemplar. */
export function correctionRow(
  overrides: Partial<CorrectionRow> = {},
): CorrectionRow {
  return {
    id: "title-1",
    slug: "azul",
    title: "Azul",
    secondaryTitle: null,
    alternateNames: [],
    bggId: 230802,
    imageUrl: "/azul.jpg",
    eans: ["4002051694104"],
    versions: [
      {
        id: "version-1",
        label: "Next Move · German",
        languages: ["German"],
        publishers: ["Next Move"],
      },
    ],
    copies: [correctionCopy()],
    privateCopies: [],
    ...overrides,
  };
}
