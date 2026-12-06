"use client";

import { useEffect, useRef, useState } from "react";
import { Copy, ScanBarcode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CodeScanner } from "@/components/ui/code-scanner";
import { CopyButton } from "@/components/ui/copy-button";
import { TextField } from "@/components/ui/field";
import { handleScanEnter } from "@/components/ui/scan-enter";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { TitleCollisionDialog } from "@/components/feature/admin-bestand/title-collision-dialog";
import {
  useEanSerialScan,
  type ScanEntry,
} from "@/components/feature/admin-bestand/use-ean-serial-scan";

/** Eine Zeile je gescanntem QR-Code, neueste oben. */
function ScanLog({ entries }: { entries: ScanEntry[] }) {
  return (
    <section className="flex min-w-0 flex-col gap-2 text-sm">
      <h3 className="font-medium">Gescannt ({entries.length})</h3>
      {entries.length === 0 ? (
        <p className="text-muted-foreground">Noch nichts gescannt.</p>
      ) : (
        <ul
          aria-label="Gescannte Exemplare"
          className="max-h-96 divide-y overflow-y-auto rounded-md border"
        >
          {entries.map((entry) => (
            <li key={entry.key} className="flex flex-col gap-0.5 px-3 py-2">
              <span className="font-medium break-words">
                inv-{entry.inventoryNumber} · {entry.title}
              </span>
              <span className="text-muted-foreground">
                <span className="font-mono">{entry.ean ?? "—"}</span> ·{" "}
                {entry.status}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function EanSerialScanDialog() {
  const [open, setOpen] = useState(false);
  const scan = useEanSerialScan();
  const scannerInput = useRef<HTMLInputElement>(null);
  const focusScanner = () => scannerInput.current?.focus();

  // Nach dem Kollisionsdialog zurück ins Handscanner-Feld (#1102).
  useEffect(() => {
    if (!open || scan.collision) return;
    const timeout = window.setTimeout(focusScanner, 0);
    return () => window.clearTimeout(timeout);
  }, [open, scan.collision]);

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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>EAN-Serienscan</DialogTitle>
          <DialogDescription>
            Je Spiel erst den QR-Code des Exemplars scannen, dann die EAN auf
            der Schachtel – per Kamera oder Handscanner. Die EAN wird am Titel
            gespeichert, danach kommt das nächste Exemplar.
          </DialogDescription>
        </DialogHeader>
        <div className="grid items-start gap-4 md:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-3">
            <TextField
              id="ean-serial-scan-handscanner"
              label="Handscanner"
              ref={scannerInput}
              autoFocus
              inputMode="none"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              onKeyDown={(event) =>
                handleScanEnter(
                  event,
                  (text) =>
                    void scan.handleDetected(text, { source: "keyboard" }),
                  { clear: true },
                )
              }
            />
            <CodeScanner
              autoStart
              onDetected={(text) => void scan.handleDetected(text)}
              onLog={scan.addLog}
              pauseLabel={
                scan.cooldownSeconds > 0
                  ? `Nächster Scan in ${scan.cooldownSeconds} s`
                  : null
              }
            />
            <div aria-live="polite" className="flex flex-col gap-2 text-sm">
              {scan.copy ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    2. EAN scannen für „{scan.copy.title}“ (inv-
                    {scan.copy.inventoryNumber})
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      scan.skip();
                      focusScanner();
                    }}
                  >
                    Exemplar überspringen
                  </Button>
                </div>
              ) : (
                <p className="font-medium">
                  1. QR-Code eines Exemplars scannen
                </p>
              )}
              {scan.cooldownSeconds > 0 && (
                <p role="timer" className="text-muted-foreground">
                  Nächster Scan in {scan.cooldownSeconds} s
                </p>
              )}
              {scan.hint && <p className="text-destructive">{scan.hint}</p>}
            </div>
          </div>
          <ScanLog entries={scan.entries} />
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
