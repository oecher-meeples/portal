"use client";

import { Badge } from "@/components/ui/badge";
import { cardVariants } from "@/components/ui/card";
import { CoverMedia } from "@/components/ui/cover-media";
import { useAction } from "@/components/ui/use-action";
import { ExplainerLevelPicker } from "@/components/entities/explainer-level-picker";
import { GameTitleLink } from "@/components/feature/erklaerbaeren/game-title-link";
import { addExplainerGame, removeExplainerGame } from "@/lib/explainer/actions";
import type { ExplainerGameRow as Row } from "@/lib/explainer/game-list";
import { cn } from "@/lib/utils/cn";

/** Eine Zeile von Tab „Meine Spiele“: Bild, Titel mit Link, Niveau-Auswahl;
 * Abmelden entfernt nur mein Niveau (das Spiel bleibt in „Gesucht“). */
export function ExplainerGameRow({
  game,
  onLevelSaved,
}: {
  game: Row;
  onLevelSaved?: () => void;
}) {
  const { run, pending, error } = useAction();

  return (
    <li
      className={cn(
        cardVariants({ size: "sm" }),
        "gap-2 p-3 sm:flex-row sm:items-center sm:gap-4",
        game.isExpansion && "ml-4 sm:ml-8",
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <CoverMedia
          imageUrl={game.imageUrl}
          alt=""
          aspect="aspect-square"
          className="w-12 shrink-0"
          sizes="48px"
        />
        <div className="flex min-w-0 flex-col gap-1">
          <GameTitleLink
            title={game.boardGameTitle}
            slug={game.slug}
            secondaryTitle={game.secondaryTitle}
          />
          <div className="flex flex-wrap gap-1.5">
            {game.isExpansion && <Badge variant="outline">Erweiterung</Badge>}
            {game.wanted && <Badge variant="warning">Erklärer gesucht</Badge>}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <div className="flex w-full flex-col gap-0.5">
          <ExplainerLevelPicker
            value={game.level}
            disabled={pending}
            onChange={(level) =>
              run(async () => {
                const result = await addExplainerGame(game.boardGameId, level);
                if (!("error" in result)) onLevelSaved?.();
                return result;
              })
            }
            onRemove={() => run(() => removeExplainerGame(game.boardGameId))}
          />
          {game.level === null && (
            <span className="text-muted-foreground text-xs">
              Noch kein Niveau eingetragen
            </span>
          )}
        </div>
      </div>
      {error && <p className="text-destructive text-sm">{error}</p>}
    </li>
  );
}
