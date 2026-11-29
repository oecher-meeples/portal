"use client";

import { ArrowDown, ArrowUp, ArrowUpDown, Check } from "lucide-react";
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
  LUDOTHEK_SORT_KEYS,
  LUDOTHEK_SORT_OPTIONS,
  type LudothekSort,
  type LudothekSortKey,
} from "@/lib/ludothek/browser-sort";
import { cn } from "@/lib/utils/cn";

/** Unterhalb von `lg` passen fünf Buttons nicht mehr neben „Spiel anlegen",
 * Kartengrößen-Regler und Ansichts-Umschalter. */
const COLLAPSE_QUERY = "(max-width: 1023px)";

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
              {LUDOTHEK_SORT_OPTIONS[key].label}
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
              {LUDOTHEK_SORT_OPTIONS[key].label}
              {active && <DirectionArrow dir={sort.dir} />}
            </button>
          </Tooltip>
        );
      })}
    </div>
  );
}
