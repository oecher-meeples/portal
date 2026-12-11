"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  LABEL_LAYOUTS,
  labelsPerPage,
  paginateLabels,
  selectLabels,
  unitLabelId,
  unitLabelQrContent,
  type LabelLayoutName,
  type LabelSelection,
  type LabelUnit,
} from "@/lib/inventory/labels";
import { Button } from "@/components/ui/button";
import { IdCombobox } from "@/components/ui/id-combobox";
import { buildLabelTreeSections } from "@/lib/inventory/label-tree";
import { ActionButton } from "@/components/ui/action-button";

function Label({
  unit,
  qrDataUrl,
  layoutName,
}: {
  unit: LabelUnit;
  qrDataUrl: string | null;
  layoutName: LabelLayoutName;
}) {
  const layout = LABEL_LAYOUTS[layoutName];
  const large = layoutName === "large";
  const hasQr = unitLabelQrContent(unit) !== null;
  const qrStyle = { width: `${layout.qrCm}cm`, height: `${layout.qrCm}cm` };
  return (
    <div
      className="flex break-inside-avoid flex-col items-center justify-center gap-1 overflow-hidden border border-dashed border-black/40 p-2"
      style={{
        width: `${layout.cellCm[0]}cm`,
        height: `${layout.cellCm[1]}cm`,
      }}
    >
      {qrDataUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={qrDataUrl} alt={unit.code} style={qrStyle} />
      ) : (
        <div
          className="flex items-center justify-center bg-black/5 text-center text-[10px]"
          style={qrStyle}
        >
          {hasQr ? null : "kein QR möglich"}
        </div>
      )}
      <p
        className={
          large
            ? "line-clamp-2 text-center text-[10pt] leading-tight font-medium"
            : "text-center text-[10px] leading-tight font-medium"
        }
      >
        {unit.label}
      </p>
      <p className={large ? "font-mono text-[11pt]" : "font-mono text-[9px]"}>
        {large ? (unitLabelId(unit) ?? unit.code) : unit.code}
      </p>
    </div>
  );
}

export function UnitLabelSheet({
  units,
  layout = "standard",
  filterable = true,
  downloadable = false,
}: {
  units: LabelUnit[];
  /** Größenvariante: `large` = A4 mit 3 × 4 großen Etiketten (#758). */
  layout?: LabelLayoutName;
  /** Filter „Nur Kartons/Regale“ anzeigen — für die Etikettenseite der Einheiten. */
  filterable?: boolean;
  /** Massen-Download als PDF oder ZIP (#1101), nur mit `games:manage`. */
  downloadable?: boolean;
}) {
  const [selection, setSelection] = useState<LabelSelection>("all");
  /** Wurzel-Einheit des Baums (#1118); `null` = flache Auswahl. */
  const [rootId, setRootId] = useState<string | null>(null);
  const [qrCodes, setQrCodes] = useState<Record<string, string>>({});
  const config = LABEL_LAYOUTS[layout];

  const sections = rootId ? buildLabelTreeSections(units, rootId) : null;
  const selected = sections
    ? sections.flatMap((section) => section.units)
    : selectLabels(units, selection);
  const pages = paginateLabels(selected, labelsPerPage(config));
  const grid = {
    gridTemplateColumns: `repeat(${config.columns}, ${config.cellCm[0]}cm)`,
    gap: `${config.gapCm}cm`,
  };
  const renderLabel = (unit: LabelUnit) => (
    <Label
      key={unit.id}
      unit={unit}
      qrDataUrl={qrCodes[unit.id] ?? null}
      layoutName={layout}
    />
  );

  // Als String, damit der Effekt am Inhalt hängt und nicht an der bei jedem
  // Rendern neuen Liste — geänderte Einheiten bekommen so neue Codes (#1163).
  const qrRequests = JSON.stringify(
    selected.map((unit) => [unit.id, unitLabelQrContent(unit)]),
  );

  useEffect(() => {
    let cancelled = false;
    const requests = JSON.parse(qrRequests) as [string, string | null][];
    Promise.all(
      requests.flatMap(([id, content]) => {
        if (!content) return [];
        return QRCode.toDataURL(content, {
          margin: 0,
          width: config.qrPx,
        }).then((dataUrl) => [id, dataUrl] as const);
      }),
    ).then((entries) => {
      if (!cancelled) setQrCodes(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, [qrRequests, config.qrPx]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        {filterable &&
          (
            [
              ["all", "Alle"],
              ["boxes", "Nur Kartons"],
              ["shelves", "Nur Regale"],
            ] as const
          ).map(([value, text]) => (
            <Button
              key={value}
              size="sm"
              variant={!rootId && selection === value ? "default" : "outline"}
              onClick={() => {
                setRootId(null);
                setSelection(value);
              }}
            >
              {text}
            </Button>
          ))}
        {filterable && (
          <div className="w-64">
            <IdCombobox
              options={[...units]
                .sort((a, b) => a.code.localeCompare(b.code))
                .map((unit) => ({
                  id: unit.id,
                  label: `${unit.code} · ${unit.label}`,
                }))}
              value={rootId}
              onValueChange={setRootId}
              placeholder="Baum ab Einheit …"
            />
          </div>
        )}
        {downloadable && (
          <>
            <ActionButton
              size="sm"
              variant="outline"
              className="ml-auto"
              action={async () => {
                const { downloadUnitQrPdf } =
                  await import("@/lib/inventory/unit-qr-export-client");
                return downloadUnitQrPdf(
                  sections ?? [{ units: selected }],
                  "etiketten.pdf",
                );
              }}
            >
              PDF
            </ActionButton>
            <ActionButton
              size="sm"
              variant="outline"
              action={async () => {
                const { downloadUnitQrZip } =
                  await import("@/lib/inventory/unit-qr-export-client");
                return downloadUnitQrZip(selected, "etiketten.zip");
              }}
            >
              ZIP (PNG)
            </ActionButton>
          </>
        )}
        <Button
          size="sm"
          className={downloadable ? undefined : "ml-auto"}
          onClick={() => window.print()}
        >
          Drucken
        </Button>
      </div>

      {sections
        ? sections.map((section) => (
            <section key={section.units[0].id} className="flex flex-col gap-2">
              <h2 className="border-b border-black pb-1 text-sm font-semibold">
                {section.heading}
              </h2>
              <div className="grid justify-center" style={grid}>
                {section.units.map(renderLabel)}
              </div>
            </section>
          ))
        : pages.map((page, pageIndex) => (
            <div
              key={pageIndex}
              className="grid justify-center print:break-after-page"
              style={grid}
            >
              {page.map(renderLabel)}
            </div>
          ))}

      <style>{`
        @media print {
          nav, header, aside { display: none !important; }
        }
        ${layout === "large" ? "@page { size: A4; margin: 1cm; }" : ""}
      `}</style>
    </div>
  );
}
