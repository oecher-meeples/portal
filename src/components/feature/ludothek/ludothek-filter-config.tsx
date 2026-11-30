"use client";

import { useState } from "react";
import { Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { useLocalStorageState } from "@/components/ui/use-local-storage-state";
import type { LudothekFilters } from "@/lib/ludothek/browser";
import {
  DEFAULT_VISIBLE_FILTER_IDS,
  availableFilterDefs,
  effectiveVisibleFilterIds,
  reviveVisibleFilterIds,
  type LudothekFilterId,
} from "@/lib/ludothek/filter-registry";

/** Je Gerät gemerkt; `localStorage.clear()` beim Abmelden setzt zurück (#578). */
const VISIBLE_FILTERS_STORAGE_KEY = "ludothek-visible-filters";

/** Welche Filter eingeblendet sind: gewählte Auswahl plus alle per URL aktiven. */
export function useVisibleLudothekFilters(
  filters: LudothekFilters,
  internal: boolean,
) {
  const [selected, setSelected] = useLocalStorageState<LudothekFilterId[]>(
    VISIBLE_FILTERS_STORAGE_KEY,
    DEFAULT_VISIBLE_FILTER_IDS,
    reviveVisibleFilterIds,
  );
  return {
    visible: effectiveVisibleFilterIds(selected, filters, internal),
    selected,
    setSelected,
  };
}

/** Zahnrad im Filterbereich: Dialog mit einem Schalter je Filter, erzeugt aus `LUDOTHEK_FILTER_DEFS`. */
export function LudothekFilterConfigButton({
  filters,
  internal,
  visible,
  selected,
  setSelected,
}: {
  filters: LudothekFilters;
  internal: boolean;
  visible: ReadonlySet<LudothekFilterId>;
  selected: readonly LudothekFilterId[];
  setSelected: (next: LudothekFilterId[]) => void;
}) {
  const [open, setOpen] = useState(false);

  function toggle(id: LudothekFilterId, on: boolean) {
    setSelected(
      on ? [...new Set([...selected, id])] : selected.filter((s) => s !== id),
    );
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        aria-label="Filter anpassen"
        onClick={(event) => {
          // Der Button sitzt in der `<summary>` — ohne das klappt der Bereich mit auf/zu.
          event.preventDefault();
          setOpen(true);
        }}
      >
        <Settings2 className="size-4" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Filter anpassen</DialogTitle>
            <DialogDescription>
              Wähle, welche Filter angezeigt werden. Per Link gesetzte Filter
              bleiben sichtbar, solange sie aktiv sind.
            </DialogDescription>
          </DialogHeader>
          <ul className="flex flex-col gap-3">
            {availableFilterDefs(internal).map((def) => {
              const id = def.id as LudothekFilterId;
              const active = def.isActive(filters);
              return (
                <li key={id} className="flex items-center justify-between">
                  <label htmlFor={`filter-switch-${id}`} className="text-sm">
                    {def.label}
                    {active && (
                      <span className="text-muted-foreground ml-2 text-xs">
                        (aktiv)
                      </span>
                    )}
                  </label>
                  <Switch
                    id={`filter-switch-${id}`}
                    checked={visible.has(id)}
                    disabled={active}
                    onCheckedChange={(on) => toggle(id, on)}
                  />
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
