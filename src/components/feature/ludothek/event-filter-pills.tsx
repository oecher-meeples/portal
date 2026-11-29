"use client";

import { FilterPill } from "@/components/ui/filter-pill";
import type { LudothekFilters } from "@/lib/ludothek/browser";
import { resolveEventFilterView } from "@/lib/ludothek/event-filter";

/**
 * Die drei Event-Filter (#727) — bewusst außerhalb des Filter-Akkordeons,
 * damit Gäste und Mitglieder sie auf einen Blick sehen. Defaults: Event-
 * Spiele an, Verfügbare an, Ausgeliehene aus; die URL trägt nur die
 * Abweichung (`alleSpiele`, `ohneVerfuegbare`, `mitAusgeliehenen`).
 */
export function EventFilterPills({
  href,
  filters,
}: {
  href: (patch: Record<string, string | undefined>) => string;
  filters: LudothekFilters;
}) {
  const view = resolveEventFilterView(filters);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <FilterPill
        label="Nur Event-Spiele anzeigen"
        href={href({ alleSpiele: view.eventGames ? "1" : undefined })}
        active={view.eventGames}
      />
      <FilterPill
        label="Verfügbare"
        href={href({ ohneVerfuegbare: view.available ? "1" : undefined })}
        active={view.available}
      />
      <FilterPill
        label="Ausgeliehene"
        href={href({ mitAusgeliehenen: view.loaned ? undefined : "1" })}
        active={view.loaned}
      />
    </div>
  );
}
