import { useEffect, useRef, useState } from "react";
import type { TitleCollision } from "@/components/feature/admin-bestand/title-collision-dialog";
import {
  changeTitleEans,
  resolveCopyForEanScan,
} from "@/lib/ludothek/title-correction-actions";
import { parseShortId } from "@/lib/short-id/short-id";

type ScanSource = "camera" | "keyboard";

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
  // Refs statt State, damit direkt aufeinanderfolgende Eingaben den neuesten
  // Stand sehen (#1102).
  const copyRef = useRef<ScanCopy | null>(null);
  const collisionRef = useRef(false);
  /** Handscanner-Eingaben, die während einer Speicherung eintreffen. */
  const queue = useRef<string[]>([]);

  const selectCopy = (next: ScanCopy | null) => {
    copyRef.current = next;
    setCopy(next);
  };
  const showCollision = (next: TitleCollision | null) => {
    collisionRef.current = next !== null;
    setCollision(next);
  };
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
    const hadCopy = copyRef.current !== null;
    setEntries((previous) => [
      entry,
      ...previous.map((old, index) =>
        index === 0 && hadCopy ? { ...old, status: "ohne EAN" } : old,
      ),
    ]);
    selectCopy(result.copy);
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
      showCollision({ boardGameId: current.boardGameId, conflict });
      updateLatest({ ean: conflict.value, status: "Kollision" });
    } else if (result.added.length > 0) {
      updateLatest({ ean: result.added[0], status: "hinzugefügt" });
    } else {
      updateLatest({ ean, status: "schon vorhanden" });
    }
    setHint(null);
    selectCopy(null);
  }

  async function processCode(text: string, source: ScanSource) {
    const current = copyRef.current;
    const shortId = parseShortId(text);
    // Derselbe Aufkleber liegt noch im Bild.
    if (shortId?.kind === "inv" && shortId.id === current?.inventoryNumber) {
      return;
    }
    if (!shortId && !current) {
      setHint("Zuerst den QR-Code eines Exemplars scannen.");
      if (source === "camera") cooldown.start();
      return;
    }
    busy.current = true;
    try {
      if (shortId || !current) await scanCopy(text);
      else await scanEan(current, text);
    } catch (caught) {
      addLog(`Speichern fehlgeschlagen: ${String(caught)}`);
      setHint("Das hat nicht geklappt. Bitte erneut scannen.");
    } finally {
      busy.current = false;
      if (source === "camera") cooldown.start();
    }
  }

  /** Arbeitet wartende Handscanner-Eingaben der Reihe nach ab. */
  async function drainQueue() {
    while (!busy.current && !collisionRef.current) {
      const next = queue.current.shift();
      if (next === undefined) return;
      await processCode(next, "keyboard");
    }
  }

  /**
   * Kamera-Codes unterliegen der Scanpause und werden verworfen, solange
   * gespeichert wird. Handscanner-Eingaben (#1102) umgehen die Pause und
   * warten in einer Schlange, statt verloren zu gehen.
   */
  async function handleDetected(
    text: string,
    { source = "camera" }: { source?: ScanSource } = {},
  ) {
    if (source === "keyboard") {
      queue.current.push(text);
      return drainQueue();
    }
    if (busy.current || cooldown.running.current || collisionRef.current) {
      return;
    }
    await processCode(text, "camera");
    await drainQueue();
  }

  function closeCollision(merged: boolean) {
    if (collision) {
      updateLatest({
        status: merged ? "durch Zusammenführen übernommen" : "verworfen",
      });
    }
    showCollision(null);
    cooldown.start();
    void drainQueue();
  }

  function skip() {
    updateLatest({ status: "übersprungen" });
    selectCopy(null);
  }

  function reset() {
    selectCopy(null);
    queue.current = [];
    setHint(null);
    setEntries([]);
    showCollision(null);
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
