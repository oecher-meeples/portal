"use client";

import { useEffect } from "react";
import { Camera, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import {
  useCodeScanner,
  type ScannerStatus,
} from "@/components/ui/use-code-scanner";

const STATUS_LABELS: Record<ScannerStatus, string> = {
  idle: "",
  starting: "Kamera wird gestartet …",
  scanning: "Bereit — Code in den Rahmen halten",
  "no-camera-access": "Kein Kamerazugriff — bitte manuell eingeben",
  "no-code-detected": "Kein Code erkannt — weiter versuchen",
};

/**
 * Fachfremde EAN/QR-Scanner-Komponente: kapselt Kamera-Vorschau, Start/Stop
 * und Status-Anzeige. Meldet erkannte Codes ausschließlich über `onDetected` —
 * kennt keine Fachdomäne (Spiele, Holdings, Einheiten, …).
 */
export function CodeScanner({
  onDetected,
  className,
  frame = true,
  stopOnDetect = false,
  onLog,
  pauseLabel = null,
  autoStart = false,
}: {
  onDetected: (text: string) => void;
  /** Gesetzt = Scanpause: Erkennungen werden verworfen, der Text liegt über
   * dem Kamerabild. */
  pauseLabel?: string | null;
  /** Diagnosezeilen des Scanners, siehe `useCodeScanner`. */
  onLog?: (line: string) => void;
  className?: string;
  frame?: boolean;
  /** Stop the camera as soon as a code is detected, instead of continuing to scan. */
  stopOnDetect?: boolean;
  /** Kamera schon beim Einblenden starten (#1080) — nur, wenn jemand den
   * Scanner gerade gezielt geöffnet hat, nicht beim Seitenaufruf. */
  autoStart?: boolean;
}) {
  const { videoRef, status, start, stop, justDetected } = useCodeScanner({
    onDetected: (text) => {
      if (stopOnDetect) stop();
      onDetected(text);
    },
    onLog,
    paused: pauseLabel !== null,
  });

  // Nur beim Einblenden: nach „Stoppen“ bleibt die Kamera aus.
  useEffect(() => {
    if (autoStart) void start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className={cn("bg-muted overflow-hidden rounded-lg border", className)}
    >
      {status === "idle" ? (
        // #839: Vor dem Start nur eine kompakte Zeile statt leerer 16:9-Fläche.
        <div className="text-muted-foreground flex items-center justify-between gap-3 px-4 py-3 text-sm">
          <span className="flex items-center gap-2">
            <Camera className="size-5" />
            Kamera ist aus
          </span>
          <Button size="sm" onClick={start}>
            Kamera starten
          </Button>
        </div>
      ) : null}
      <div
        className={cn(
          "relative flex aspect-video items-center justify-center",
          status === "idle" && "hidden",
        )}
      >
        <video
          ref={videoRef}
          className="h-full w-full object-cover"
          muted
          playsInline
        />
        {frame && (
          <div className="border-primary pointer-events-none absolute top-1/2 left-1/2 aspect-square h-3/4 -translate-x-1/2 -translate-y-1/2 rounded-lg border-2" />
        )}
        {pauseLabel !== null && (
          <div className="absolute inset-x-0 bottom-0 bg-black/70 px-3 py-2 text-center text-sm font-semibold text-white">
            {pauseLabel}
          </div>
        )}
        {justDetected && (
          <div className="animate-in fade-in-0 zoom-in-75 pointer-events-none absolute inset-0 flex items-center justify-center bg-emerald-500/20 duration-150">
            <CheckCircle2 className="size-16 text-emerald-400 drop-shadow" />
          </div>
        )}
      </div>
      {status !== "idle" && (
        <div className="bg-card text-foreground flex items-center justify-between gap-3 border-t px-4 py-2.5 text-sm">
          <span>{STATUS_LABELS[status]}</span>
          <Button size="sm" variant="ghost" onClick={stop}>
            Stoppen
          </Button>
        </div>
      )}
    </div>
  );
}
