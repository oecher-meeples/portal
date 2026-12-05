import Link from "next/link";
import { TableCell, TableRow } from "@/components/ui/table";
import { StatusPill } from "@/components/ui/status-pill";
import { Highlight } from "@/components/ui/highlight";
import { GameZustandPill } from "@/components/entities/game-zustand-pill";
import { LocationChainCell } from "@/components/entities/location-chain-cell";
import { EditBoardGameDialog } from "@/components/widgets/board-game/edit-board-game-dialog";
import { GameActionsMenu } from "@/components/widgets/game-holding/game-actions-menu";
import type { AdminBestandMatch } from "@/components/feature/admin-bestand/admin-bestand-search";
import type { AdminBoardGameRow } from "@/lib/ludothek/admin-bestand-rows";
import { formatValueCents } from "@/lib/ludothek/game-copy-acquisition";

type TitleRef = { id: string; title: string };

/** Treffer in Angaben ohne eigene Spalte — sonst bliebe unklar, warum die
 * Zeile in den Suchergebnissen steht (#1029). */
function HiddenMatches({
  game,
  match,
  search,
}: {
  game: AdminBoardGameRow;
  match: AdminBestandMatch;
  search: string;
}) {
  const entries: { label: string; text: string; term?: string }[] = [];
  // Nur, wenn der angezeigte Titel den Treffer nicht schon selbst zeigt.
  if (!match.title && match.alternateName) {
    entries.push({ label: "Auch", text: match.alternateName, term: search });
  }
  if (match.ean) entries.push({ label: "EAN", text: match.ean });
  if (match.bggId) {
    entries.push({ label: "BGG-ID", text: String(game.bggId) });
  }

  return entries.map((entry) => (
    <div
      key={entry.label}
      className="text-muted-foreground text-xs font-normal"
    >
      {entry.label}: <Highlight text={entry.text} term={entry.term} />
    </div>
  ));
}

export function AdminBestandRow({
  game,
  match,
  search,
  canAdmin,
  mechanicsOptions,
  onMerge,
  onDelete,
}: {
  game: AdminBoardGameRow;
  match: AdminBestandMatch;
  search: string;
  canAdmin: boolean;
  /** Vorschläge für das Mechaniken-Multiselect im Bearbeiten-Dialog. */
  mechanicsOptions: string[];
  onMerge: (title: TitleRef) => void;
  onDelete: (title: TitleRef) => void;
}) {
  const isDeinventarised = game.status === "DEINVENTARISED";
  const title = match.title ? (
    <Highlight text={game.title} term={search} />
  ) : (
    game.title
  );
  const titleRef = { id: game.boardGameId, title: game.title };

  return (
    <TableRow className={isDeinventarised ? "opacity-60" : undefined}>
      <TableCell
        className={
          isDeinventarised ? "font-medium line-through" : "font-medium"
        }
      >
        {isDeinventarised ? (
          title
        ) : (
          <Link
            href={`/ludothek/${game.boardGameSlug}`}
            className="hover:underline"
          >
            {title}
          </Link>
        )}
        {game.needsCompletenessCheck && (
          <StatusPill label="Prüfung offen" tone="warning" className="ml-2" />
        )}
        <HiddenMatches game={game} match={match} search={search} />
      </TableCell>
      <TableCell className="text-muted-foreground">
        {match.inventoryNumber ? (
          <Highlight text={String(game.inventoryNumber)} />
        ) : (
          (game.inventoryNumber ?? "—")
        )}
      </TableCell>
      <TableCell className="text-muted-foreground whitespace-nowrap">
        {game.valueCents != null ? formatValueCents(game.valueCents) : "—"}
      </TableCell>
      <TableCell>
        <LocationChainCell
          responsibleName={game.responsibleName}
          responsibleContactMeeple={game.responsibleContactMeeple}
          unitChain={game.unitChain}
        />
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap items-center gap-1.5">
          <GameZustandPill zustand={game.zustand} />
          {game.isUnconfirmed && (
            <StatusPill label="unbestätigt" tone="warning" />
          )}
        </div>
      </TableCell>
      <TableCell className="text-muted-foreground">
        {game.lastCheckedAt ?? "—"}
      </TableCell>
      <TableCell className="text-right">
        {isDeinventarised ? (
          game.archivedReason && (
            <span className="text-muted-foreground text-sm">
              {game.archivedReason}
            </span>
          )
        ) : (
          <div className="flex justify-end gap-2">
            <EditBoardGameDialog
              game={game}
              mechanicsOptions={mechanicsOptions}
            />
            <GameActionsMenu
              copyIds={[game.id]}
              boardGameId={game.boardGameId}
              boardGameTitle={game.title}
              titleActions={[
                {
                  label: "Zusammenführen mit …",
                  onSelect: () => onMerge(titleRef),
                },
                ...(canAdmin
                  ? [
                      {
                        label: "Titel löschen",
                        destructive: true,
                        onSelect: () => onDelete(titleRef),
                      },
                    ]
                  : []),
              ]}
            />
          </div>
        )}
      </TableCell>
    </TableRow>
  );
}
