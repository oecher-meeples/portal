"use client";

import { useCallback, useState } from "react";
import {
  loadCopyActionData,
  type CopyActionData,
} from "@/lib/ludothek/copy-action-data";

/** Lädt Rechte und Exemplar-Daten für Menü und Quick-Actions (#849). */
export function useCopyActionData(gameCopyIds: string[]) {
  const [data, setData] = useState<CopyActionData | null>(null);
  const key = gameCopyIds.join(",");

  const reload = useCallback(async () => {
    setData(await loadCopyActionData(key.split(",")));
  }, [key]);

  return { data, reload };
}
