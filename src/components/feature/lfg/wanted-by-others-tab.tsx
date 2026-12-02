import Link from "next/link";
import { ArrowDown, ArrowUp } from "lucide-react";
import { FilterPill } from "@/components/ui/filter-pill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { LfgBoardGameOption } from "@/components/feature/lfg/create-lfg-dialog";
import { WantedTitleCard } from "@/components/feature/lfg/wanted-title-card";
import type { WantedByOthersPage } from "@/lib/ludothek/wanted-by-others";
import {
  WANTED_FILTER_KEYS,
  WANTED_FILTER_LABELS,
  WANTED_SORT_KEYS,
  WANTED_SORT_LABELS,
  defaultWantedDir,
  wantedHref,
  type WantedParams,
} from "@/lib/ludothek/wanted-by-others-params";

/** Tab „Das möchten andere spielen“ (#929). Sortierung, Filter und Suche
 * stecken in der URL (`FilterPill`-Links + GET-Formular), die Daten kommen
 * serverseitig — ohne Hover bedienbar. */
export function WantedByOthersTab({
  params,
  page,
  boardGameOptions,
  viewerAddress,
}: {
  params: WantedParams;
  page: WantedByOthersPage;
  boardGameOptions: LfgBoardGameOption[];
  viewerAddress: string | null;
}) {
  const reset = { ...params, pages: 1 };

  return (
    <div className="flex flex-col gap-4">
      <form action="/lfg" className="flex gap-2">
        <input type="hidden" name="tab" value="wunsch" />
        {params.sort !== "count" && (
          <input type="hidden" name="sort" value={params.sort} />
        )}
        {WANTED_FILTER_KEYS.filter((key) => params.filters[key]).map((key) => (
          <input key={key} type="hidden" name={key} value="1" />
        ))}
        <Input
          name="q"
          defaultValue={params.query}
          placeholder="Titel suchen…"
          aria-label="Titel suchen"
          className="max-w-xs"
        />
        <Button type="submit" variant="outline">
          Suchen
        </Button>
      </form>

      <div
        className="flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label="Sortieren"
      >
        {WANTED_SORT_KEYS.map((key) => {
          const active = params.sort === key;
          const dir = active
            ? params.dir === "desc"
              ? "asc"
              : "desc"
            : defaultWantedDir(key);
          const Arrow = params.dir === "desc" ? ArrowDown : ArrowUp;
          return (
            <FilterPill
              key={key}
              active={active}
              href={wantedHref({ ...reset, sort: key, dir })}
              label={WANTED_SORT_LABELS[key]}
              className="inline-flex items-center gap-1"
              {...(active && { icon: <Arrow className="size-3" /> })}
            />
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {WANTED_FILTER_KEYS.map((key) => (
          <FilterPill
            key={key}
            active={params.filters[key]}
            href={wantedHref({
              ...reset,
              filters: { ...params.filters, [key]: !params.filters[key] },
            })}
            label={WANTED_FILTER_LABELS[key]}
          />
        ))}
      </div>

      {page.items.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Gerade möchte niemand sonst etwas spielen. Trag deine Wunschspiele auf
          deiner Profilkarte „Das möchte ich spielen“ ein.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {page.items.map((item) => (
            <WantedTitleCard
              key={item.boardGameId}
              item={item}
              boardGameOptions={boardGameOptions}
              viewerAddress={viewerAddress}
            />
          ))}
        </div>
      )}

      {page.hasMore && (
        <Button
          variant="outline"
          className="self-center"
          render={
            <Link
              href={wantedHref({ ...params, pages: params.pages + 1 })}
              scroll={false}
            >
              Mehr laden
            </Link>
          }
        />
      )}
    </div>
  );
}
