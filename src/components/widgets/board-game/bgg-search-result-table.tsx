"use client";

import { ZoomableThumbnail } from "@/components/ui/zoomable-thumbnail";
import { useBggSearchImages } from "@/components/widgets/board-game/use-bgg-search-images";
import type { BggSearchResult } from "@/lib/bgg/client";
import { cn } from "@/lib/utils/cn";

/** Trefferliste der BGG-Namenssuche mit Bild je Treffer (#1067). */
export function BggSearchResultTable({
  results,
  selectedId,
  onSelect,
  onConfirm,
}: {
  results: BggSearchResult[];
  selectedId: number | null;
  onSelect: (bggId: number) => void;
  onConfirm: (bggId: number) => void;
}) {
  const images = useBggSearchImages(results.map((result) => result.bggId));

  if (results.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Kein Treffer passt zum Filter.
      </p>
    );
  }

  return (
    <div className="max-h-96 overflow-y-auto rounded-md border">
      <table className="w-full text-left text-sm">
        <thead className="bg-muted/50 sticky top-0 z-10">
          <tr>
            <th className="px-3 py-2 font-medium">
              <span className="sr-only">Bild</span>
            </th>
            <th className="px-3 py-2 font-medium">Titel</th>
            <th className="px-3 py-2 font-medium">Jahr</th>
          </tr>
        </thead>
        <tbody>
          {results.map((result) => (
            <tr
              key={result.bggId}
              onClick={() => onSelect(result.bggId)}
              onDoubleClick={() => onConfirm(result.bggId)}
              className={cn(
                "hover:bg-accent hover:text-accent-foreground cursor-pointer border-t",
                selectedId === result.bggId &&
                  "bg-accent text-accent-foreground",
              )}
            >
              <td className="w-px px-3 py-1">
                {/* Bild und Großansicht übernehmen den Treffer nicht. */}
                <span
                  className="flex"
                  onClick={(event) => event.stopPropagation()}
                  onDoubleClick={(event) => event.stopPropagation()}
                >
                  <ZoomableThumbnail
                    imageUrl={images[result.bggId] ?? null}
                    title={result.title}
                    className="w-12"
                    sizes="48px"
                  />
                </span>
              </td>
              <td className="px-3 py-2">{result.title}</td>
              <td className="px-3 py-2">{result.yearPublished ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
