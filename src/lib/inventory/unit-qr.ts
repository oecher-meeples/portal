import { scannerModeHref } from "@/lib/ludothek/scanner-modes";
import { unitLabelQrContent, type LabelUnit } from "@/lib/inventory/labels";

/**
 * QR-Download einer Einheit (#1101). Zwei Inhalte:
 * - `short-link`: `…/id/e-0001` — Scanner-Felder lesen die Einheit, die
 *   Handykamera öffnet die Detailansicht.
 * - `move`: `…/scan?modus=uebergeben&ziel=<unitId>` — öffnet „Übergeben“
 *   mit diesem Ziel. Wirkt mit der Handykamera und auf der Scan-Seite,
 *   nicht in den übrigen Scanner-Feldern des Portals.
 */
export type UnitQrVariant = "short-link" | "move";

export const UNIT_QR_VARIANT_LABELS: Record<UnitQrVariant, string> = {
  "short-link": "Short-Link",
  move: "Umlagerung mit Ziel",
};

export const UNIT_QR_MOVE_HINT =
  "Funktioniert mit der Handykamera und auf der Scan-Seite, nicht in den übrigen Scanner-Feldern des Portals.";

export type UnitQrLabel = { content: string; title: string; subtitle: string };

type QrUnit = Pick<LabelUnit, "id" | "code" | "label">;

/** Etikett-Inhalt; `null`, wenn der Code keine Short-ID hat. `origin` ist
 * die Adresse der App (`window.location.origin`) für den Umlagerungs-Link. */
export function unitQrLabel(
  unit: QrUnit,
  variant: UnitQrVariant,
  origin: string,
): UnitQrLabel | null {
  const content =
    variant === "move"
      ? `${origin}${scannerModeHref("uebergeben", unit.id)}`
      : unitLabelQrContent(unit);
  if (!content) return null;
  return {
    content,
    title: variant === "move" ? `Umlagern nach ${unit.label}` : unit.label,
    subtitle: unit.code,
  };
}

/** Dateiname: Code zuerst (sortiert in der ZIP), dann das Label. */
export function unitQrFilename(unit: QrUnit, variant: UnitQrVariant) {
  const safeLabel = unit.label.replace(/[\\/:*?"<>|]/g, "").trim();
  const suffix = variant === "move" ? "_umlagern" : "";
  return `${unit.code}_${safeLabel}${suffix}.png`;
}
