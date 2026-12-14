import { useEffect, useRef, useState } from "react";
import type { IScannerControls } from "@zxing/browser";
import { notifyCodeDetected } from "@/components/ui/scan-feedback";

/**
 * ZXing erst laden, wenn jemand die Kamera startet (#529) — sonst landet es
 * im JS jeder Seite mit Scanner-Dialog (u. a. die öffentliche Ludothek),
 * auch wenn ihn nie jemand öffnet.
 */
async function createReader() {
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] =
    await Promise.all([import("@zxing/browser"), import("@zxing/library")]);
  // Nur die hier tatsächlich gebrauchten Formate erkennen: QR (Short-ID-
  // Etiketten für Exemplare/Einheiten) und EAN-13/EAN-8 (Spiele). Ohne diese Einschränkung
  // versucht der Reader bei jedem Frame alle Barcode-Formate (Micro QR,
  // Aztec, Codabar, PDF417, …), was die Erkennung unzuverlässig macht.
  const hints = new Map([
    [
      DecodeHintType.POSSIBLE_FORMATS,
      [BarcodeFormat.QR_CODE, BarcodeFormat.EAN_13, BarcodeFormat.EAN_8],
    ],
  ]);
  return {
    // Standard sind 500 ms Pause nach einem Treffer; so lange soll die zweite,
    // bestätigende Lesung nicht auf sich warten lassen.
    reader: new BrowserMultiFormatReader(hints, {
      delayBetweenScanSuccess: 100,
    }),
    formatName: (format: number | undefined) =>
      format === undefined ? "unbekannt" : String(BarcodeFormat[format]),
  };
}

/** ZXing versucht etwa zweimal pro Sekunde zu lesen: alle ~10 s eine Meldung. */
const LOG_EVERY_MISSES = 20;

function videoSize(video: HTMLVideoElement | null) {
  return video ? `${video.videoWidth}×${video.videoHeight}` : "?";
}

// Ein liegengelassener Barcode wird sonst bei jedem Video-Frame erneut erkannt —
// dieselbe Erkennung innerhalb dieses Fensters ignorieren wir, ein neuer Code
// (oder derselbe nach Ablauf) löst wieder aus.
const REDETECT_COOLDOWN_MS = 1500;

/** Ein Code zählt erst nach zwei gleichen Lesungen in diesem Abstand (#571). */
const CONFIRM_WINDOW_MS = 2000;

/**
 * Kamera-Track beenden, ohne dass ein Fehler des Browsers (Chrome/Android:
 * „setPhotoOptions failed", wenn der Track schon endet) die UI mitreißt (#572).
 */
function stopControls(controls: IScannerControls | null) {
  try {
    controls?.stop();
  } catch {
    // Kamera ist ohnehin bereits beendet.
  }
}

export type ScannerStatus =
  "idle" | "starting" | "scanning" | "no-camera-access" | "no-code-detected";

/**
 * Encapsulates camera access and QR/barcode decoding via @zxing/browser — chosen
 * over the native BarcodeDetector API because it also works on iOS Safari.
 * A manual input field must always stay available alongside this hook.
 */
export function useCodeScanner({
  onDetected,
  onLog,
  paused = false,
}: {
  onDetected: (text: string) => void;
  /** Solange gesetzt, werden Erkennungen stumm verworfen (Scanpause). */
  paused?: boolean;
  /** Diagnosezeilen zu Kamerastart und Erkennung (#571). */
  onLog?: (line: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  // Der Reader hält seinen Callback ab `start()` fest — über die Refs sieht er
  // trotzdem den aktuellen Zustand des Aufrufers.
  const onDetectedRef = useRef(onDetected);
  const onLogRef = useRef(onLog);
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
    onDetectedRef.current = onDetected;
    onLogRef.current = onLog;
  });
  const controlsRef = useRef<IScannerControls | null>(null);
  const lastDetectionRef = useRef<{ text: string; at: number } | null>(null);
  /** Erste Lesung, die noch auf ihre Bestätigung wartet. */
  const pendingRef = useRef<{ text: string; at: number } | null>(null);
  // Zählt Start/Stop-Wechsel hoch (#572): ein `stop()` während des laufenden
  // `start()` macht dessen Ergebnis ungültig, statt es später zu überschreiben.
  const runRef = useRef(0);
  const [status, setStatus] = useState<ScannerStatus>("idle");
  const [justDetected, setJustDetected] = useState(false);

  function stop() {
    runRef.current += 1;
    pendingRef.current = null;
    stopControls(controlsRef.current);
    controlsRef.current = null;
    setStatus("idle");
  }

  async function start() {
    if (!videoRef.current) return;

    const run = ++runRef.current;
    setStatus("starting");
    const startedAt = Date.now();
    let searchingSince = startedAt;
    let misses = 0;
    const log = (line: string) => onLogRef.current?.(line);
    log(`Kamerastart · ${navigator.userAgent}`);

    try {
      const { reader, formatName } = await createReader();
      if (!videoRef.current || run !== runRef.current) return;
      const controls = await reader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (result, error) => {
          if (result) {
            if (pausedRef.current) {
              pendingRef.current = null;
              return;
            }
            const text = result.getText();
            const now = Date.now();
            const last = lastDetectionRef.current;
            if (
              last &&
              last.text === text &&
              now - last.at < REDETECT_COOLDOWN_MS
            ) {
              return;
            }
            const format = formatName(result.getBarcodeFormat?.());
            const pending = pendingRef.current;
            if (
              pending?.text !== text ||
              now - pending.at > CONFIRM_WINDOW_MS
            ) {
              if (pending) log(`Verworfene Einzellesung: „${pending.text}“`);
              pendingRef.current = { text, at: now };
              log(`Erste Lesung: ${format} „${text}“`);
              return;
            }
            pendingRef.current = null;
            lastDetectionRef.current = { text, at: now };
            log(
              `Erkannt: ${format} „${text}“ nach ${now - searchingSince} ms, ${misses} Fehlversuche, Video ${videoSize(videoRef.current)}`,
            );
            searchingSince = now;
            misses = 0;

            notifyCodeDetected();
            setJustDetected(true);
            onDetectedRef.current(text);
            return;
          }
          if (error) {
            misses += 1;
            if (misses % LOG_EVERY_MISSES === 0) {
              log(
                `Seit ${Math.round((Date.now() - searchingSince) / 1000)} s kein Code, ${misses} Fehlversuche, Video ${videoSize(videoRef.current)}`,
              );
            }
            setStatus((current) =>
              current === "scanning" ? "no-code-detected" : current,
            );
          }
        },
      );
      if (run !== runRef.current) {
        stopControls(controls);
        return;
      }
      controlsRef.current = controls;
      setStatus("scanning");
      searchingSince = Date.now();
      log(`Kamera bereit nach ${searchingSince - startedAt} ms`);
    } catch (caught) {
      log(
        `Kamerastart fehlgeschlagen: ${caught instanceof Error ? `${caught.name}: ${caught.message}` : String(caught)}`,
      );
      if (run === runRef.current) setStatus("no-camera-access");
    }
  }

  useEffect(() => stop, []);

  useEffect(() => {
    if (!justDetected) return;
    const timeout = window.setTimeout(() => setJustDetected(false), 600);
    return () => window.clearTimeout(timeout);
  }, [justDetected]);

  return { videoRef, status, start, stop, justDetected };
}
