import { EVENT_UNIT_CODE_PREFIX } from "@/lib/inventory/codes";
import { slugify } from "@/lib/utils/slug";

const BERLIN_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Berlin",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const UMLAUTS: Record<string, string> = {
  ä: "ae",
  ö: "oe",
  ü: "ue",
  ß: "ss",
};

/** Titel → kebab-case, Umlaute als ae/oe/ue/ss (die Basis-`slugify` würde sie streichen). */
function kebabTitle(title: string): string {
  return slugify(
    title.toLowerCase().replace(/[äöüß]/g, (char) => UMLAUTS[char] ?? char),
  );
}

/**
 * Code der Event-Einheit (#738): `OM-EVENT-<kebab(titel)>-<YYYY-MM-DD>` aus
 * Titel und erstem Eventtag (Europe/Berlin). Entsteht nur beim Anlegen — der
 * Code ändert sich nie mehr, auch wenn Titel oder Datum später wechseln.
 */
export function eventUnitCode(event: { title: string; startsAt: Date }) {
  const day = BERLIN_DAY.format(event.startsAt);
  const kebab = kebabTitle(event.title);
  return `${EVENT_UNIT_CODE_PREFIX}${kebab ? `${kebab}-` : ""}${day}`;
}
