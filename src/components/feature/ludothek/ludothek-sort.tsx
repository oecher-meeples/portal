"use client";

import { useEffect, type ComponentType } from "react";
import {
  ArrowDown,
  ArrowDownAZ,
  ArrowUp,
  ArrowUpDown,
  Brain,
  Check,
  Flame,
  Hexagon,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip } from "@/components/ui/tooltip";
import { useMediaQuery } from "@/components/ui/use-media-query";
import {
  DEFAULT_LUDOTHEK_SORT,
  LUDOTHEK_SORT_KEYS,
  LUDOTHEK_SORT_OPTIONS,
  parseStoredSort,
  serializeSort,
  type LudothekSort,
  type LudothekSortKey,
} from "@/lib/ludothek/browser-sort";
import { cn } from "@/lib/utils/cn";

/** Unterhalb von `lg` passen fünf Buttons nicht mehr neben „Spiel anlegen",
 * Kartengrößen-Regler und Ansichts-Umschalter. */
const COLLAPSE_QUERY = "(max-width: 1023px)";

/** Darstellung je Sortierung (#807) — Icon steht hinter dem Titel. */
const SORT_ICONS: Record<
  LudothekSortKey,
  ComponentType<{ className?: string }>
> = {
  title: ArrowDownAZ,
  new: Sparkles,
  popular: TrendingUp,
  hot: Flame,
  rating: Hexagon,
  weight: Brain,
};

/** #809: zuletzt gewählte Sortierung je Gerät (Schlüssel + Richtung). */
const SORT_STORAGE_KEY = "ludothek-sort";

export function rememberSort(sort: LudothekSort) {
  try {
    localStorage.setItem(SORT_STORAGE_KEY, serializeSort(sort));
  } catch {
    // Speicher gesperrt (privates Fenster) — dann gilt nur die URL.
  }
}

/** Stellt die gemerkte Sortierung her, wenn die URL keine vorgibt (URL hat Vorrang). */
export function useRestoreStoredSort(
  urlHasSort: boolean,
  restore: (sort: LudothekSort) => void,
) {
  useEffect(() => {
    if (urlHasSort) return;
    try {
      const stored = parseStoredSort(localStorage.getItem(SORT_STORAGE_KEY));
      if (
        stored &&
        serializeSort(stored) !== serializeSort(DEFAULT_LUDOTHEK_SORT)
      )
        restore(stored);
    } catch {
      // siehe `rememberSort`
    }
    // Nur einmal beim Öffnen — spätere URL-Wechsel sind bewusste Nutzeraktionen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

function SortLabel({ sortKey }: { sortKey: LudothekSortKey }) {
  const Icon = SORT_ICONS[sortKey];
  return (
    <>
      {LUDOTHEK_SORT_OPTIONS[sortKey].label}
      <Icon className="size-3.5" aria-hidden />
    </>
  );
}

function DirectionArrow({ dir }: { dir: LudothekSort["dir"] }) {
  const Icon = dir === "desc" ? ArrowDown : ArrowUp;
  return (
    <Icon
      className="size-3.5"
      aria-label={dir === "desc" ? "absteigend" : "aufsteigend"}
    />
  );
}

/** Sortierung der Ludothek (#711): fünf Buttons, auf schmalen Viewports ein
 * Menü. Klick auf die aktive Sortierung wechselt die Richtung. Der Zustand
 * lebt in der URL — `onSelect` navigiert, hier gibt es keinen eigenen State. */
export function LudothekSortControl({
  sort,
  onSelect,
}: {
  sort: LudothekSort | undefined;
  onSelect: (key: LudothekSortKey) => void;
}) {
  const collapsed = useMediaQuery(COLLAPSE_QUERY);

  if (collapsed) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button variant="outline" size="sm" aria-label="Sortieren">
              <ArrowUpDown className="size-4" />
              {sort ? LUDOTHEK_SORT_OPTIONS[sort.key].label : "Sortieren"}
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-auto">
          {LUDOTHEK_SORT_KEYS.map((key) => (
            <DropdownMenuItem key={key} onClick={() => onSelect(key)}>
              {sort?.key === key ? (
                <Check className="size-4" />
              ) : (
                <span className="size-4" />
              )}
              <SortLabel sortKey={key} />
              {sort?.key === key && <DirectionArrow dir={sort.dir} />}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <div
      className="flex items-center gap-1.5"
      role="group"
      aria-label="Sortieren"
    >
      {LUDOTHEK_SORT_KEYS.map((key) => {
        const active = sort?.key === key;
        return (
          <Tooltip key={key} content={LUDOTHEK_SORT_OPTIONS[key].hint}>
            <button
              type="button"
              onClick={() => onSelect(key)}
              aria-pressed={active}
              className={cn(
                "inline-flex h-8 items-center gap-1 rounded-md border px-2.5 text-sm transition-colors",
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <SortLabel sortKey={key} />
              {active && <DirectionArrow dir={sort.dir} />}
            </button>
          </Tooltip>
        );
      })}
    </div>
  );
}
