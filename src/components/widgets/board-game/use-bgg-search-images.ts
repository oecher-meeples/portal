"use client";

import { useEffect, useState } from "react";
import { BGG_IMAGE_BATCH_SIZE } from "@/lib/bgg/search-images";
import { loadBggImagesAction } from "@/lib/ludothek/board-games-bgg-import";

/** Mehr Treffer bekommen erst beim Eingrenzen der Liste ein Bild. */
const MAX_IMAGES = 60;

/** Lädt die Bilder der angezeigten Suchtreffer stapelweise nach (#1067) —
 * die Liste selbst steht sofort. */
export function useBggSearchImages(bggIds: number[]) {
  const [images, setImages] = useState<Record<number, string | null>>({});
  const missing = bggIds.slice(0, MAX_IMAGES).filter((id) => !(id in images));
  const batchKey = missing.slice(0, BGG_IMAGE_BATCH_SIZE).join(",");

  useEffect(() => {
    if (!batchKey) return;
    let cancelled = false;
    const batch = batchKey.split(",").map(Number);
    const store = (found: Record<number, string>) => {
      if (cancelled) return;
      setImages((current) => ({
        ...current,
        ...Object.fromEntries(batch.map((id) => [id, found[id] ?? null])),
      }));
    };
    void (async () => {
      try {
        store(await loadBggImagesAction(batch));
      } catch {
        store({});
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [batchKey]);

  return images;
}
