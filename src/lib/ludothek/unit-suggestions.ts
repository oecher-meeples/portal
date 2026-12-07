import { matchesUnitCode } from "@/lib/inventory/codes";
import {
  findUnitAncestor,
  unitChainLabel,
  type UnitMoveOption,
} from "@/lib/ludothek/unit-chain";

/**
 * Gemeinsame Vorschlagsquelle für alle Einlagerungsort-Felder (#1121): pro
 * Einheit der volle Pfad samt Code als Anzeige (`Keller → Regal 5 → Fach 3 ·
 * OM-E-0003`), gesucht wird aber nur im eigenen Label der untersten Ebene,
 * im aktuellen Code (Präfix optional, #1120) und — erst nach „Aliase
 * laden“ — in den alten Codes. Der Pfad zählt nie als Suchtext. Reine
 * Daten, damit Server-Komponenten sie an Client-Komponenten geben können.
 */
export type UnitSuggestion = {
  id: string;
  label: string;
  ownLabel: string;
  code: string;
  aliases: string[];
};

/** Was ins Ziel wandert: Einheiten, Spiele oder beides (#1113). Gesperrte
 * Einheiten nehmen keine Einheit auf, „Kann Spiele aufnehmen“ = aus kein
 * Spiel. */
export type UnitMoveCargo = { units: boolean; games: boolean };

export function unitSuggestions(
  units: UnitMoveOption[],
  {
    cargo = { units: false, games: false },
    excludeTreeOf,
  }: { cargo?: UnitMoveCargo; excludeTreeOf?: string } = {},
): UnitSuggestion[] {
  const unitById = new Map(units.map((unit) => [unit.id, unit]));
  const parentById = new Map(units.map((u) => [u.id, u.parentUnitId]));
  return units
    .filter(
      (unit) =>
        !unit.retired &&
        !unit.event &&
        !(cargo.units && unit.locked) &&
        !(cargo.games && unit.acceptsGames === false) &&
        !(
          excludeTreeOf &&
          findUnitAncestor(unit.id, parentById, (id) => id === excludeTreeOf)
        ),
    )
    .map((unit) => ({
      id: unit.id,
      label: `${unitChainLabel(unit.id, unitById)} · ${unit.code}`,
      ownLabel: unit.label,
      code: unit.code,
      aliases: unit.aliases ?? [],
    }));
}

/**
 * Mögliche Ziele beim Umlagern aus bzw. von `unitId` (#1031): alle aktiven
 * Einheiten außer ihr selbst und allem, was in ihr steht (sonst entstünde ein
 * Kreis), gefiltert nach dem, was wandert (#1113).
 */
export function unitMoveTargets(
  unitId: string,
  units: UnitMoveOption[],
  cargo: UnitMoveCargo = { units: true, games: false },
) {
  return unitSuggestions(units, { cargo, excludeTreeOf: unitId });
}

/** Abgleich für `IdCombobox` (#1121). Optionen ohne Code (Event-Ziele,
 * „Keine übergeordnete Einheit“) matchen wie bisher über ihr Label. */
export function matchesUnitOption(
  option: {
    label: string;
    ownLabel?: string;
    code?: string;
    aliases?: string[];
  },
  query: string,
  withAliases: boolean,
): boolean {
  const needle = query.trim().toLocaleLowerCase("de");
  if (!needle) return true;
  const own = (option.ownLabel ?? option.label).toLocaleLowerCase("de");
  if (own.includes(needle)) return true;
  if (!option.code) return false;
  if (matchesUnitCode(query, option.code)) return true;
  return (
    withAliases &&
    (option.aliases ?? []).some((alias) => matchesUnitCode(query, alias))
  );
}

/** In jedes Einheiten-`IdCombobox` gespreizt (#1121): eigener Abgleich und
 * „Aliase laden“ als letzter Eintrag. */
export const UNIT_COMBOBOX_SEARCH = {
  matches: matchesUnitOption,
  extendSearchLabel: "Aliase laden",
};
