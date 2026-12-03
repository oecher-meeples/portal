const BERLIN_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Label der Event-Einheit (#738): `<Titel> · <YYYY-MM-DD>` mit dem ersten Eventtag (Europe/Berlin). */
export function eventUnitLabel(event: { title: string; startsAt: Date }) {
  return `${event.title} · ${BERLIN_DAY.format(event.startsAt)}`;
}
