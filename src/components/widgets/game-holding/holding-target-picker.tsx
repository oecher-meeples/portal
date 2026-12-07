"use client";

import { useState } from "react";
import { IdCombobox } from "@/components/ui/id-combobox";
import { ScanSearchDialog } from "@/components/ui/scan-search-dialog";
import { parseScannedCode } from "@/lib/inventory/codes";
import { shortenScannedText } from "@/lib/short-id/short-id";
import type { UnitMoveOption } from "@/lib/ludothek/unit-chain";
import {
  UNIT_COMBOBOX_SEARCH,
  unitSuggestions,
  type UnitSuggestion,
} from "@/lib/ludothek/unit-suggestions";

/** Ein wählbares Ziel. Gegen `matchValue` wird ein gescannter Text
 * abgeglichen (Einheiten: der Code, Personen: der Anzeigename). Einheiten
 * tragen zusätzlich die Felder der Vorschlagsquelle (#1121): gesucht wird im
 * eigenen Label und Code, nach „Aliase laden“ auch in den alten Codes. */
export type HoldingTarget = {
  id: string;
  label: string;
  matchValue: string;
} & Partial<Pick<UnitSuggestion, "ownLabel" | "code" | "aliases">>;

export function meepleTargets(
  meeples: { id: string; displayName: string }[],
): HoldingTarget[] {
  return meeples.map((m) => ({
    id: m.id,
    label: m.displayName,
    matchValue: m.displayName,
  }));
}

/** Einheiten als Ziel für ein Spiel, mit vollem Pfad (#1121) — ohne
 * solche, die keine Spiele aufnehmen (#1113). */
export function unitTargets(units: UnitMoveOption[]): HoldingTarget[] {
  return unitSuggestions(units, { cargo: { units: false, games: true } }).map(
    (suggestion) => ({ ...suggestion, matchValue: suggestion.code }),
  );
}

/** Wie ein Ziel gewählt wurde. `meeple-qr` ist der persönliche QR-Code des
 * Ziel-Meeples (#465). Den Code hat die Person dann selbst vorgezeigt, die
 * Buchung gilt deshalb sofort als bestätigt. */
export type TargetPickSource = "input" | "scan" | "meeple-qr";

/**
 * Gescannten Text einem Ziel zuordnen. Meeple-QR matcht per Id, ein
 * Einheiten-Etikett (Short-ID-URL oder `OM-BOX-…`, #547) exakt per Code.
 * Freitext matcht exakt oder, falls das nicht klappt, als eindeutiger
 * Teiltreffer. Weil ein Scan im Panel die Buchung sofort auslöst (#573),
 * gilt ein mehrdeutiger Teiltreffer als „kein Ziel“.
 */
export function matchScannedTarget(
  targets: HoldingTarget[],
  text: string,
): { id: string; source: TargetPickSource } | null {
  const parsed = parseScannedCode(text);
  if (parsed.kind === "meeple") {
    const match = targets.find((target) => target.id === parsed.value);
    return match ? { id: match.id, source: "meeple-qr" } : null;
  }
  if (parsed.kind === "unit-id") {
    // Umlagerungs-Link eines Einheiten-QR-Codes (#1101).
    const match = targets.find((target) => target.id === parsed.unitId);
    return match ? { id: match.id, source: "scan" } : null;
  }

  const needle = (parsed.kind === "unit" ? parsed.value : text)
    .trim()
    .toLowerCase();
  if (!needle) return null;
  const exact = targets.find(
    (target) =>
      target.matchValue.toLowerCase() === needle ||
      // Altes Etikett (#1120): der Code lebt als Alias weiter.
      (parsed.kind === "unit" &&
        target.aliases?.some((alias) => alias.toLowerCase() === needle)),
  );
  if (exact) return { id: exact.id, source: "scan" };
  if (parsed.kind === "unit") return null;

  const partial = targets.filter((target) =>
    target.matchValue.toLowerCase().includes(needle),
  );
  return partial.length === 1 ? { id: partial[0].id, source: "scan" } : null;
}

/**
 * Ziel-Picker für Weitergeben, Rückgabe an Person und Umlagern (#573),
 * gemeinsam für `GameHoldingPanel` und die Mini-Dialoge. Er besteht aus einer
 * durchsuchbaren Auswahl (Enter übernimmt den ersten Treffer) und einem
 * Scan-Button. Ob eine Wahl die Aktion sofort auslöst (Panel) oder nur
 * vormerkt (Dialog mit Absende-Button), entscheidet der Aufrufer in `onPick`.
 */
export function HoldingTargetPicker({
  targets,
  value,
  onPick,
  placeholder = "Ziel suchen …",
}: {
  targets: HoldingTarget[];
  value: string | null;
  /** `null`, wenn das Eingabefeld geleert wurde. */
  onPick: (id: string | null, source: TargetPickSource) => void;
  placeholder?: string;
}) {
  const [scanError, setScanError] = useState<string | null>(null);

  function pickScanned(text: string) {
    const match = matchScannedTarget(targets, text);
    setScanError(match ? null : "Kein passendes Ziel erkannt.");
    if (match) onPick(match.id, match.source);
    return match;
  }

  /** Enter des Handscanners: Etikett-Codes wie beim Kamera-Scan (#1076),
   * getippte Namen bleiben bei der Auswahlliste. */
  function submitCode(text: string) {
    const { kind } = parseScannedCode(text);
    if (kind !== "copy" && kind !== "unit" && kind !== "meeple") return null;
    const match = pickScanned(text);
    const target = targets.find((candidate) => candidate.id === match?.id);
    return target?.label ?? shortenScannedText(text);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <IdCombobox
            options={targets}
            {...(targets.some((target) => target.code)
              ? UNIT_COMBOBOX_SEARCH
              : {})}
            value={value}
            onValueChange={(id) => {
              setScanError(null);
              onPick(id, "input");
            }}
            placeholder={placeholder}
            onSubmitText={submitCode}
          />
        </div>
        <ScanSearchDialog onScanned={pickScanned} />
      </div>
      {scanError && <p className="text-destructive text-sm">{scanError}</p>}
    </div>
  );
}
