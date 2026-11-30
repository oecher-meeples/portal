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
  return new BrowserMultiFormatReader(hints);
}

// Ein liegengelassener Barcode wird sonst bei jedem Video-Frame erneut erkannt —
// dieselbe Erkennung innerhalb dieses Fensters ignorieren wir, ein neuer Code
// (oder derselbe nach Ablauf) löst wieder aus.
const REDETECT_COOLDOWN_MS = 1500;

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
}: {
  onDetected: (text: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const lastDetectionRef = useRef<{ text: string; at: number } | null>(null);
  // Zählt Start/Stop-Wechsel hoch (#572): ein `stop()` während des laufenden
  // `start()` macht dessen Ergebnis ungültig, statt es später zu überschreiben.
  const runRef = useRef(0);
  const [status, setStatus] = useState<ScannerStatus>("idle");
  const [justDetected, setJustDetected] = useState(false);

  function stop() {
    runRef.current += 1;
    stopControls(controlsRef.current);
    controlsRef.current = null;
    setStatus("idle");
  }

  async function start() {
    if (!videoRef.current) return;

    const run = ++runRef.current;
    setStatus("starting");

    try {
      const reader = await createReader();
      if (!videoRef.current || run !== runRef.current) return;
      const controls = await reader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (result, error) => {
          if (result) {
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
            lastDetectionRef.current = { text, at: now };

            notifyCodeDetected();
            setJustDetected(true);
            onDetected(text);
            return;
          }
          if (error) {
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
    } catch {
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
