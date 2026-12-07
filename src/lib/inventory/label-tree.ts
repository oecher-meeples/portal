/**
 * Etiketten für einen Einheiten-Baum ab einer Wurzel (#1118). Ein Abschnitt
 * pro Einheit mit Kindern: die Einheit selbst, dann ihre direkten Kinder
 * ohne eigene Kinder, natürlich nach Label sortiert („Fach 2“ vor
 * „Fach 10“). Kinder mit eigenen Kindern bekommen danach ihren eigenen
 * Abschnitt (Tiefensuche: Regal A samt Fächern, dann Regal B). Jede Einheit
 * steht genau einmal auf dem Bogen. Ausgemusterte und Event-Einheiten
 * bleiben draußen.
 */

export type LabelTreeUnit = {
  id: string;
  label: string;
  parentUnitId?: string | null;
  retired?: boolean;
  event?: boolean;
};

export type LabelTreeSection<U> = { heading: string; units: U[] };

const collator = new Intl.Collator("de", { numeric: true });
const MAX_DEPTH = 32;

export function buildLabelTreeSections<U extends LabelTreeUnit>(
  units: U[],
  rootId: string,
): LabelTreeSection<U>[] {
  const printable = units.filter((unit) => !unit.retired && !unit.event);
  const root = printable.find((unit) => unit.id === rootId);
  if (!root) return [];

  const childrenOf = (id: string) =>
    printable
      .filter((unit) => unit.parentUnitId === id)
      .sort((a, b) => collator.compare(a.label, b.label));

  const sections: LabelTreeSection<U>[] = [];
  const visit = (unit: U, depth: number) => {
    const children = depth < MAX_DEPTH ? childrenOf(unit.id) : [];
    const withChildren = children.filter((c) => childrenOf(c.id).length > 0);
    sections.push({
      heading: unit.label,
      units: [unit, ...children.filter((c) => !withChildren.includes(c))],
    });
    for (const child of withChildren) visit(child, depth + 1);
  };
  visit(root, 0);
  return sections;
}
