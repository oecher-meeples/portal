import { useEffect, useRef, useState } from "react";
import type { TitleCollision } from "@/components/feature/admin-bestand/title-collision-dialog";
import {
  changeTitleEans,
  resolveCopyForEanScan,
} from "@/lib/ludothek/title-correction-actions";
import { parseShortId } from "@/lib/short-id/short-id";

type ScanCopy = { inventoryNumber: number; boardGameId: string; title: string };

/** Eine Zeile je gescanntem QR-Code; `ean` bleibt leer, bis sie gescannt ist. */
export type ScanEntry = {
  key: number;
  inventoryNumber: number;
  title: string;
  ean: string | null;
  status: string;
};

/** Scanpause nach jedem verarbeiteten Code, gegen versehentliche Folgescans. */
const COOLDOWN_SECONDS = 2;

function useCountdown() {
  const [seconds, setSeconds] = useState(0);
  const running = useRef(false);

  useEffect(() => {
    running.current = seconds > 0;
    if (seconds === 0) return;
    const timeout = window.setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => window.clearTimeout(timeout);
  }, [seconds]);

  return {
    seconds,
    running,
    start() {
      running.current = true;
      setSeconds(COOLDOWN_SECONDS);
    },
    stop() {
      running.current = false;
      setSeconds(0);
    },
  };
}

/** Begrenzt das Diagnoseprotokoll (#571) auf die jüngsten Zeilen. */
const MAX_LOG_LINES = 200;

const timestamp = () => new Date().toLocaleTimeString("de-DE");

/** Ablauf des Serienscans (#1011): QR-Code des Exemplars → EAN → nächstes. */
export function useEanSerialScan() {
  const [copy, setCopy] = useState<ScanCopy | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [entries, setEntries] = useState<ScanEntry[]>([]);
  const nextKey = useRef(0);
  const cooldown = useCountdown();
  const [collision, setCollision] = useState<TitleCollision | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const busy = useRef(false);

  const addLog = (line: string) => {
    console.info("[ean-serienscan]", line);
    setLog((lines) =>
      [...lines, `${timestamp()} ${line}`].slice(-MAX_LOG_LINES),
    );
  };
  /** Ändert die jüngste Zeile — sie gehört zum aktuellen Exemplar. */
  const updateLatest = (patch: Partial<ScanEntry>) =>
    setEntries(([latest, ...rest]) => [{ ...latest, ...patch }, ...rest]);

  async function scanCopy(text: string) {
    const result = await resolveCopyForEanScan(text);
    if (!("copy" in result) || !result.copy) {
      setHint("error" in result ? (result.error ?? null) : null);
      return;
    }
    const { inventoryNumber, title } = result.copy;
    const entry = {
      key: nextKey.current++,
      inventoryNumber,
      title,
      ean: null,
      status: "wartet auf EAN",
    };
    setEntries((previous) => [
      entry,
      ...previous.map((old, index) =>
        index === 0 && copy ? { ...old, status: "ohne EAN" } : old,
      ),
    ]);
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
      updateLatest({ ean: conflict.value, status: "Kollision" });
    } else if (result.added.length > 0) {
      updateLatest({ ean: result.added[0], status: "hinzugefügt" });
    } else {
      updateLatest({ ean, status: "schon vorhanden" });
    }
    setHint(null);
    setCopy(null);
  }

  async function handleDetected(text: string) {
    if (busy.current || cooldown.running.current || collision) return;
    const shortId = parseShortId(text);
    // Derselbe Aufkleber liegt noch im Bild.
    if (shortId?.kind === "inv" && shortId.id === copy?.inventoryNumber) return;
    if (!shortId && !copy) {
      setHint("Zuerst den QR-Code eines Exemplars scannen.");
      cooldown.start();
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
      cooldown.start();
    }
  }

  function closeCollision(merged: boolean) {
    if (collision) {
      updateLatest({
        status: merged ? "durch Zusammenführen übernommen" : "verworfen",
      });
    }
    setCollision(null);
    cooldown.start();
  }

  function skip() {
    updateLatest({ status: "übersprungen" });
    setCopy(null);
  }

  function reset() {
    setCopy(null);
    setHint(null);
    setEntries([]);
    setCollision(null);
    setLog([]);
    cooldown.stop();
  }

  return {
    copy,
    hint,
    entries,
    collision,
    log,
    cooldownSeconds: cooldown.seconds,
    addLog,
    handleDetected,
    closeCollision,
    skip,
    reset,
  };
}
