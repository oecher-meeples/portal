"use client";

import { useImperativeHandle, useState, type Ref } from "react";
import { scanReceiveGame } from "@/lib/ludothek/scanner-actions";
import {
  RECEIVE_OUTCOME_LABELS,
  spieleCount,
  toCopyChoices,
  type CopyChoice,
} from "@/lib/ludothek/scanner-modes";
import { HandoverModeChoice } from "@/components/widgets/game-holding/handover-mode-choice";
import {
  RECEIVE_MODE_DESCRIPTIONS,
  type HandoverMode,
} from "@/lib/ludothek/handover-mode";
import {
  ScanSeriesLog,
  UnitBulkDialog,
  type UnitBulkPrompt,
} from "@/components/feature/scan/scan-series-log";
import {
  resultBooking,
  unknownScanText,
  useScanSeries,
  type ScanModeHandle,
} from "@/components/feature/scan/use-scan-series";

/**
 * Modus „Erhalten" (#538): jedes gescannte Spiel landet bestätigt bei mir —
 * aus einer Einheit ausgeliehen, von einer anderen Person übernommen oder
 * eine offene Übergabe bestätigt. Die Buchung wählt `scanReceiveGame`.
 * Eine gescannte Einheit bietet nach Rückfrage an, alle Spiele darin zu
 * erhalten.
 */
export function ReceiveSeries({ ref }: { ref: Ref<ScanModeHandle> }) {
  const [unitPrompt, setUnitPrompt] = useState<
    (UnitBulkPrompt & { games: CopyChoice[] }) | null
  >(null);
  // #852: einmal vor dem ersten Scan gewählt, ohne Vorauswahl; eine Änderung
  // gilt ab dem nächsten Scan.
  const [mode, setMode] = useState<HandoverMode | null>(null);
  const series = useScanSeries({
    mode: "receive",
    book: async (game) => {
      if (!mode) {
        return {
          tone: "info",
          text: "Erst „Zum Ausleihen“ oder „Zur Weitergabe“ wählen.",
        };
      }
      return resultBooking(
        game,
        await scanReceiveGame(game.id, mode),
        ({ outcome }) => {
          const unchanged =
            outcome === "already-mine" || outcome === "from-unit";
          return {
            loanedCopyId: mode === "loan" && !unchanged ? game.id : undefined,
            label: RECEIVE_OUTCOME_LABELS[outcome],
            tone: unchanged ? "info" : "success",
            counts: unchanged ? 0 : 1,
          };
        },
      );
    },
    onOtherScan: (resolved) => {
      if (resolved.kind === "unit") {
        if (resolved.contents.length === 0) {
          return { tone: "info", text: `${resolved.unit.label} ist leer.` };
        }
        setUnitPrompt({
          label: resolved.unit.label,
          count: resolved.contents.length,
          games: toCopyChoices(resolved.contents),
        });
        return null;
      }
      return {
        tone: "info",
        text:
          resolved.kind === "unknown"
            ? unknownScanText(resolved)
            : "Im Modus Erhalten nur Spiele oder Einheiten scannen.",
      };
    },
  });

  useImperativeHandle(ref, () => ({ handleCode: series.handleCode }));

  return (
    <ScanSeriesLog
      series={series}
      countLabel={(count) => `${spieleCount(count)} erhalten`}
      emptyHint="Noch nichts gescannt."
    >
      <p className="text-muted-foreground text-sm">
        Scanne nacheinander alle Spiele, die du bekommst. Jedes wird sofort
        bestätigt auf dich gebucht.
      </p>
      <HandoverModeChoice
        value={mode}
        onChange={setMode}
        descriptions={RECEIVE_MODE_DESCRIPTIONS}
      />
      <UnitBulkDialog
        unit={unitPrompt}
        verb="erhalten"
        onConfirm={() => series.bookAll(unitPrompt?.games ?? [])}
        onClose={() => setUnitPrompt(null)}
      />
    </ScanSeriesLog>
  );
}
