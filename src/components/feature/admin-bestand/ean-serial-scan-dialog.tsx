"use client";

import { useRef, useState } from "react";
import { Copy, ScanBarcode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CodeScanner } from "@/components/ui/code-scanner";
import { CopyButton } from "@/components/ui/copy-button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  TitleCollisionDialog,
  type TitleCollision,
} from "@/components/feature/admin-bestand/title-collision-dialog";
import {
  changeTitleEans,
  resolveCopyForEanScan,
} from "@/lib/ludothek/title-correction-actions";
import { parseShortId } from "@/lib/short-id/short-id";

type ScanCopy = { inventoryNumber: number; boardGameId: string; title: string };

/** Begrenzt das Diagnoseprotokoll (#571) auf die jüngsten Zeilen. */
const MAX_LOG_LINES = 200;

const timestamp = () => new Date().toLocaleTimeString("de-DE");

/** Ablauf des Serienscans (#1011): QR-Code des Exemplars → EAN → nächstes. */
function useEanSerialScan() {
  const [copy, setCopy] = useState<ScanCopy | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [results, setResults] = useState<string[]>([]);
  const [collision, setCollision] = useState<TitleCollision | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const busy = useRef(false);

  const addLog = (line: string) => {
    console.info("[ean-serienscan]", line);
    setLog((lines) =>
      [...lines, `${timestamp()} ${line}`].slice(-MAX_LOG_LINES),
    );
  };
  const addResult = (line: string) => setResults((lines) => [line, ...lines]);

  async function scanCopy(text: string) {
    const result = await resolveCopyForEanScan(text);
    if (!("copy" in result) || !result.copy) {
      setHint("error" in result ? (result.error ?? null) : null);
      return;
    }
    setCopy(result.copy);
    setHint(null);
  }

  async function scanEan(current: ScanCopy, ean: string) {
    const result = await changeTitleEans(current.boardGameId, { add: [ean] });
    if (!("conflicts" in result) || !result.conflicts) {
      setHint("error" in result ? (result.error ?? null) : null);
      return;
    }
    const [conflict] = result.conflicts;
    if (conflict) {
      setCollision({ boardGameId: current.boardGameId, conflict });
    } else if (result.added.length > 0) {
      addResult(`${current.title}: EAN ${result.added[0]} hinzugefügt.`);
    } else {
      addResult(`${current.title}: EAN schon vorhanden — weiter.`);
    }
    setHint(null);
    setCopy(null);
  }

  async function handleDetected(text: string) {
    if (busy.current || collision) return;
    const shortId = parseShortId(text);
    // Derselbe Aufkleber liegt noch im Bild.
    if (shortId?.kind === "inv" && shortId.id === copy?.inventoryNumber) return;
    if (!shortId && !copy) {
      setHint("Zuerst den QR-Code eines Exemplars scannen.");
      return;
    }
    busy.current = true;
    try {
      if (shortId || !copy) await scanCopy(text);
      else await scanEan(copy, text);
    } catch (caught) {
      addLog(`Speichern fehlgeschlagen: ${String(caught)}`);
      setHint("Das hat nicht geklappt. Bitte erneut scannen.");
    } finally {
      busy.current = false;
    }
  }

  function closeCollision(merged: boolean) {
    if (collision) {
      const { current, value } = collision.conflict;
      addResult(
        `${current.title}: EAN ${value} ${merged ? "durch Zusammenführen übernommen" : "verworfen"}.`,
      );
    }
    setCollision(null);
  }

  function reset() {
    setCopy(null);
    setHint(null);
    setResults([]);
    setCollision(null);
    setLog([]);
  }

  return {
    copy,
    hint,
    results,
    collision,
    log,
    addLog,
    handleDetected,
    closeCollision,
    skip: () => setCopy(null),
    reset,
  };
}

export function EanSerialScanDialog() {
  const [open, setOpen] = useState(false);
  const scan = useEanSerialScan();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) scan.reset();
      }}
    >
      <DialogTrigger
        render={
          <Button variant="outline">
            <ScanBarcode className="size-4" />
            EAN-Serienscan
          </Button>
        }
      />
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>EAN-Serienscan</DialogTitle>
          <DialogDescription>
            Je Spiel erst den QR-Code des Exemplars scannen, dann die EAN auf
            der Schachtel. Die EAN wird am Titel gespeichert, danach kommt das
            nächste Exemplar.
          </DialogDescription>
        </DialogHeader>
        <CodeScanner
          onDetected={(text) => void scan.handleDetected(text)}
          onLog={scan.addLog}
        />
        <div aria-live="polite" className="flex flex-col gap-2 text-sm">
          {scan.copy ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium">
                2. EAN scannen für „{scan.copy.title}“ (inv-
                {scan.copy.inventoryNumber})
              </p>
              <Button size="sm" variant="outline" onClick={scan.skip}>
                Exemplar überspringen
              </Button>
            </div>
          ) : (
            <p className="font-medium">1. QR-Code eines Exemplars scannen</p>
          )}
          {scan.hint && <p className="text-destructive">{scan.hint}</p>}
          {scan.results.length > 0 && (
            <ul className="text-muted-foreground flex flex-col gap-1">
              {scan.results.map((line, index) => (
                <li key={scan.results.length - index}>{line}</li>
              ))}
            </ul>
          )}
        </div>
        {scan.log.length > 0 && (
          <details className="text-xs">
            <summary className="cursor-pointer">
              Scanner-Protokoll (bei Erkennungsproblemen)
            </summary>
            <div className="flex flex-col items-start gap-2 pt-2">
              <CopyButton
                value={scan.log.join("\n")}
                label="Kopieren"
                icon={Copy}
                size="sm"
              />
              <pre className="bg-muted max-h-40 w-full overflow-auto rounded p-2 whitespace-pre-wrap">
                {scan.log.join("\n")}
              </pre>
            </div>
          </details>
        )}
        {scan.collision && (
          <TitleCollisionDialog
            collision={scan.collision}
            onClose={scan.closeCollision}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
