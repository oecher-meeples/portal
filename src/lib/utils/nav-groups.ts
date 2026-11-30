import {
  CalendarClock,
  Dice5,
  Newspaper,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

/**
 * Themengruppen innerhalb von „Administration“ (#802). Jede Gruppe hat eine
 * eigene Eltern-Seite (Kachelansicht ihrer Unterseiten); die Einträge der
 * Gruppe tragen `subgroup: <id>` in `NAV_GROUPS`. Bewusst ohne Import aus
 * `nav-config.ts`, damit dort die Einträge die Gruppen-IDs typisieren können.
 */
export type NavSubgroupId = "inhalte" | "verein" | "ludothek" | "events";

export type NavSubgroup = {
  id: NavSubgroupId;
  label: string;
  icon: LucideIcon;
  description: string;
  /** Eltern-Seite mit den Kacheln der sichtbaren Unterseiten. */
  href: string;
};

/** Ein Segment je Gruppe unter `/admin/bereich/` statt `/admin/<id>`: „events“
 * ist als Route schon die Event-Verwaltung. */
const subgroup = (
  id: NavSubgroupId,
  label: string,
  icon: LucideIcon,
  description: string,
): NavSubgroup => ({
  id,
  label,
  icon,
  description,
  href: `/admin/bereich/${id}`,
});

export const NAV_SUBGROUPS: Record<NavSubgroupId, NavSubgroup> = {
  inhalte: subgroup(
    "inhalte",
    "Inhalte",
    Newspaper,
    "News, Blog und Benachrichtigungen.",
  ),
  verein: subgroup(
    "verein",
    "Verein",
    UsersRound,
    "Mitglieder, Einladungen und Beitragseinzug.",
  ),
  ludothek: subgroup(
    "ludothek",
    "Ludothek",
    Dice5,
    "Spielebestand, Inventur und Ausleihen.",
  ),
  events: subgroup(
    "events",
    "Events",
    CalendarClock,
    "Veranstaltungen, Schichten und Bring & Buy Kasse.",
  ),
};

export function isNavSubgroupId(value: string): value is NavSubgroupId {
  return Object.hasOwn(NAV_SUBGROUPS, value);
}

/** Ein Menüsegment: einzelner Eintrag oder eine Gruppe aufeinanderfolgender
 * Einträge derselben Themengruppe. */
export type NavEntry<T> =
  | { kind: "item"; item: T }
  | { kind: "subgroup"; subgroup: NavSubgroup; items: T[] };

/**
 * Fasst aufeinanderfolgende Einträge mit gleicher `subgroup` zusammen. Die
 * Reihenfolge in `NAV_GROUPS` bleibt erhalten; Einträge ohne `subgroup`
 * (Dashboard, Einstellungen, alle Nicht-Admin-Einträge) bleiben einzeln.
 */
export function buildNavEntries<T extends { subgroup?: NavSubgroupId }>(
  items: readonly T[],
): NavEntry<T>[] {
  const entries: NavEntry<T>[] = [];
  for (const item of items) {
    const last = entries[entries.length - 1];
    if (!item.subgroup) {
      entries.push({ kind: "item", item });
    } else if (
      last?.kind === "subgroup" &&
      last.subgroup.id === item.subgroup
    ) {
      last.items.push(item);
    } else {
      entries.push({
        kind: "subgroup",
        subgroup: NAV_SUBGROUPS[item.subgroup],
        items: [item],
      });
    }
  }
  return entries;
}

/**
 * Der eine aktive Menüeintrag zu einem Pfad: der mit dem längsten passenden
 * Präfix (`/admin/bestand/ausleihen` schlägt `/admin/bestand`, `/admin`
 * leuchtet nicht mehr auf jeder Admin-Seite). Eltern-Seiten der Themengruppen
 * zählen mit. `null`, wenn kein Eintrag passt.
 */
export function findActiveNavHref(
  pathname: string,
  groups: readonly {
    items: readonly { href: string; subgroup?: NavSubgroupId }[];
  }[],
): string | null {
  const hrefs = groups.flatMap((group) =>
    group.items.flatMap((item) =>
      item.subgroup
        ? [item.href, NAV_SUBGROUPS[item.subgroup].href]
        : [item.href],
    ),
  );
  let best: string | null = null;
  for (const href of hrefs) {
    const matches =
      href === "/"
        ? pathname === "/"
        : pathname === href || pathname.startsWith(`${href}/`);
    if (matches && (best === null || href.length > best.length)) best = href;
  }
  return best;
}
