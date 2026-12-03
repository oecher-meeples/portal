export type EventFilterView = {
  eventGames: boolean;
  available: boolean;
  loaned: boolean;
};

/** Effektive Stellung der drei Event-Pills (#727) — Defaults: Event-Spiele
 * an, Verfügbare an, Ausgeliehene aus. */
export function resolveEventFilterView(filters: {
  showAllGames?: boolean;
  hideAvailable?: boolean;
  showLoaned?: boolean;
}): EventFilterView {
  return {
    eventGames: !filters.showAllGames,
    available: !filters.hideAvailable,
    loaned: Boolean(filters.showLoaned),
  };
}
