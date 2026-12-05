"use client";

import Link from "next/link";
import { ZoomableThumbnail } from "@/components/ui/zoomable-thumbnail";
import { GameZustandPill } from "@/components/entities/game-zustand-pill";
import { GameActionsMenu } from "@/components/widgets/game-holding/game-actions-menu";
import type { UnitGame } from "@/lib/ludothek/unit-games";

/** Die Spiele einer Einheit: Cover mit Zoom, Name, Inventarnummer, Zustand
 * und je ein ⋮-Menü (#1042). */
export function UnitGameList({ games }: { games: UnitGame[] }) {
  if (games.length === 0) {
    return <p className="text-muted-foreground py-2 text-sm">Leer.</p>;
  }
  return (
    <ul className="flex flex-col divide-y text-sm">
      {games.map((game) => (
        <li key={game.copyId} className="flex items-center gap-3 py-2">
          <ZoomableThumbnail imageUrl={game.imageUrl} title={game.title} />
          <div className="min-w-0 flex-1">
            <Link
              href={`/ludothek/${game.boardGameSlug}`}
              className="link-brand block truncate"
            >
              {game.title}
            </Link>
            <span className="text-muted-foreground">
              {game.inventoryNumber === null
                ? "ohne Inventarnummer"
                : `Inv.-Nr. ${game.inventoryNumber}`}
            </span>
          </div>
          <GameZustandPill zustand={game.zustand} />
          <GameActionsMenu
            copyIds={[game.copyId]}
            boardGameId={game.boardGameId}
            boardGameTitle={game.title}
          />
        </li>
      ))}
    </ul>
  );
}
