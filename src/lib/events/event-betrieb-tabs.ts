export type EventBetriebTab =
  "verleih" | "privat" | "info" | "schichtplan" | "auswertung";

export const EVENT_BETRIEB_TAB_LABELS: Record<EventBetriebTab, string> = {
  verleih: "Verleih",
  privat: "Private Spiele",
  info: "Info",
  schichtplan: "Schichtplan",
  auswertung: "Auswertung",
};

/**
 * Tab-Sichtbarkeit des Event-Betriebs (#720): Verleih und Private Spiele = `event:games`,
 * Info = `event:games` oder `event:stats`, Auswertung = `event:stats`.
 * Der Schichtplan (#1032) ist für alle da, die überhaupt einen Tab sehen.
 */
export function visibleEventBetriebTabs({
  canGames,
  canStats,
}: {
  canGames: boolean;
  canStats: boolean;
}): EventBetriebTab[] {
  const tabs: EventBetriebTab[] = [];
  if (canGames) tabs.push("verleih", "privat");
  if (canGames || canStats) tabs.push("info", "schichtplan");
  if (canStats) tabs.push("auswertung");
  return tabs;
}

/** `?tab=` → sichtbarer Tab, sonst der erste sichtbare. */
export function resolveEventBetriebTab(
  value: string | undefined,
  visible: readonly EventBetriebTab[],
): EventBetriebTab | null {
  const requested = visible.find((tab) => tab === value);
  return requested ?? visible[0] ?? null;
}

/** Tab und gewähltes Event stecken in der URL (`?tab=`, `?event=`, #741). */
export function eventBetriebHref(
  tab: EventBetriebTab,
  eventId?: string | null,
): string {
  const params = new URLSearchParams();
  if (tab !== "verleih") params.set("tab", tab);
  if (eventId) params.set("event", eventId);
  const query = params.toString();
  return query ? `/event-ausleihe?${query}` : "/event-ausleihe";
}
