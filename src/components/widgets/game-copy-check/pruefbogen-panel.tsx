"use client";

import { caughtActionErrorText } from "@/components/ui/stale-deployment";
import { useEffect, useState } from "react";
import { CheckReportList } from "@/components/entities/loan-hint-details";
import { Button } from "@/components/ui/button";
import { Explained } from "@/components/ui/explained";
import { SCAN_ACTION_DESCRIPTIONS } from "@/lib/ludothek/scanner-modes";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  confirmGameCondition,
  reportGameDefect,
} from "@/lib/ludothek/game-copy-check-actions";
import {
  GAME_ISSUE_KINDS,
  GAME_ISSUE_LABELS,
  type GameIssueKind,
} from "@/lib/ludothek/game-issue";
import { loanHintsAction } from "@/lib/ludothek/loan-hint-actions";
import type { OpenCheckReport } from "@/lib/ludothek/loan-hint-types";

/** Woher der Prüfbogen liest und wohin er speichert. Eine Event-Rückgabe
 * (#1079) prüft die Rechte anders als die Ludothek. */
export type CheckActions = {
  loadReports: (gameCopyId: string) => Promise<OpenCheckReport[]>;
  confirm: (
    gameCopyId: string,
    condition: string,
    fullyChecked: boolean,
  ) => Promise<unknown>;
  report: (
    gameCopyId: string,
    kind: GameIssueKind,
    note: string,
    fullyChecked: boolean,
  ) => Promise<{ error?: string }>;
};

const LUDOTHEK_ACTIONS: CheckActions = {
  loadReports: async (gameCopyId) => {
    const result = await loanHintsAction([gameCopyId]);
    return ("value" in result && result.value?.[0]?.reports) || [];
  },
  confirm: (...args) => confirmGameCondition(...args),
  report: (...args) => reportGameDefect(...args),
};

export function PruefbogenPanel({
  gameCopyId,
  title,
  inventoryNumber,
  onDone,
  actions = LUDOTHEK_ACTIONS,
}: {
  gameCopyId: string;
  title: string;
  /** Inventarnummer des Exemplars (#270, ganzzahlig seit #543). */
  inventoryNumber?: number | null;
  onDone: () => void;
  actions?: CheckActions;
}) {
  const [mode, setMode] = useState<"idle" | GameIssueKind>("idle");
  const [condition, setCondition] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [fullyChecked, setFullyChecked] = useState(false);
  const [reports, setReports] = useState<OpenCheckReport[]>([]);

  useEffect(() => {
    let stale = false;
    void actions.loadReports(gameCopyId).then((loaded) => {
      if (!stale) setReports(loaded);
    });
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `actions` ist meist ein frisches Objekt
  }, [gameCopyId]);

  async function handleConfirm() {
    setBusy(true);
    setError(null);
    try {
      await actions.confirm(gameCopyId, condition, fullyChecked);
    } catch (caught) {
      setError(
        caughtActionErrorText(
          caught,
          "Die Kontrolle konnte nicht gespeichert werden.",
        ),
      );
      return;
    } finally {
      setBusy(false);
    }
    onDone();
  }

  async function handleReportDefect(kind: GameIssueKind) {
    setBusy(true);
    setError(null);
    const result = await actions.report(gameCopyId, kind, note, fullyChecked);
    setBusy(false);

    if (result.error) {
      setError(result.error);
      return;
    }
    onDone();
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="font-serif text-lg font-bold">{title}</p>
      <p className="text-muted-foreground text-sm">
        Prüfbogen{inventoryNumber ? ` · Inv.-Nr. ${inventoryNumber}` : ""}
      </p>

      {reports.length > 0 && (
        <div className="flex max-h-48 flex-col gap-1 overflow-y-auto rounded-md border p-3 text-sm">
          <p className="font-semibold">Offene Meldungen</p>
          <CheckReportList reports={reports} />
        </div>
      )}

      <Label htmlFor={`fully-checked-${gameCopyId}`} className="font-normal">
        <Switch
          id={`fully-checked-${gameCopyId}`}
          checked={fullyChecked}
          onCheckedChange={setFullyChecked}
        />
        Vollständig geprüft
      </Label>
      {fullyChecked && (
        <p className="bg-primary/10 rounded-md p-2 text-sm">
          Die Bemerkung ersetzt alle bisherigen Meldungen: Sie muss jeden noch
          bestehenden Mangel nennen und bleibt sonst leer.
        </p>
      )}

      {mode === "idle" && (
        <div className="flex flex-col gap-3">
          {error && <p className="text-destructive text-sm">{error}</p>}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="condition">
              Zustand (optional)
            </label>
            <Input
              id="condition"
              value={condition}
              onChange={(event) => setCondition(event.target.value)}
              placeholder="z. B. gut, leichte Gebrauchsspuren"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Explained text={SCAN_ACTION_DESCRIPTIONS.checkComplete}>
              <Button size="sm" disabled={busy} onClick={handleConfirm}>
                Vollständig — bestätigen
              </Button>
            </Explained>
            {GAME_ISSUE_KINDS.map((kind) => (
              <Explained key={kind} text={SCAN_ACTION_DESCRIPTIONS.checkDefect}>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-destructive/40 text-destructive hover:bg-destructive/10"
                  disabled={busy}
                  onClick={() => setMode(kind)}
                >
                  {GAME_ISSUE_LABELS[kind]}
                </Button>
              </Explained>
            ))}
          </div>
        </div>
      )}

      {mode !== "idle" && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="defect-note">
              {GAME_ISSUE_LABELS[mode]} — was ist los?
            </label>
            <Textarea
              id="defect-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              required
            />
          </div>
          {error && <p className="text-destructive text-sm">{error}</p>}
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              className="border-destructive/40 text-destructive hover:bg-destructive/10"
              disabled={busy || !note.trim()}
              onClick={() => handleReportDefect(mode)}
            >
              {mode === "nicht_spielbar"
                ? "Speichern (→ Wartung)"
                : "Speichern"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => setMode("idle")}
            >
              Abbrechen
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
