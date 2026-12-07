import {
  Archive,
  Home,
  Newspaper,
  HeartHandshake,
  FileText,
  LayoutDashboard,
  Dice5,
  ScanLine,
  Users,
  ShieldCheck,
  Tag,
  UserCircle,
  BarChart3,
  ChartNoAxesCombined,
  Boxes,
  Landmark,
  UserCog,
  ShoppingBasket,
  Settings,
  GraduationCap,
  CalendarClock,
  ClipboardCheck,
  HandHeart,
  Wrench,
  ClipboardList,
  Bell,
  History,
  type LucideIcon,
} from "lucide-react";
import type { PermissionKey } from "@/lib/auth/permission-keys";
import type { NavSubgroupId } from "./nav-groups";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Breadcrumb label for the section this item belongs to. */
  section: string;
  /** Overrides the group's minTier for this one item (e.g. #96). */
  minTier?: Tier;
  /**
   * Permission key(s) required to see this item (any match is enough).
   * Used for Administration items so e.g. a Redakteur/Kassenwart/Spielewart
   * sees only the entries their role grants, instead of the coarse "admin"
   * tier gating the whole group. Overrides minTier when set — an admin
   * previewing a lower tier still hides these (see sidebar.tsx).
   */
  permission?: PermissionKey | readonly PermissionKey[];
  /** Themengruppe in „Administration“ (#802) — Menü und Eltern-Seite
   * gruppieren danach; Einträge ohne Wert stehen ungruppiert. */
  subgroup?: NavSubgroupId;
  /** Kurzbeschreibung für die Kachel auf der Eltern-Seite der Themengruppe. */
  description?: string;
  /**
   * Extra data-dependent visibility gate on top of tier/permission —
   * "openHelperRequest" (#155, event-wide): hides "Helferplan" unless a
   * future event has `Event.helperPhase` at least "Helfer gesucht".
   *  * "activeMembership" (#537): hides the Scanner for an "ausgetreten"
   * Meeple — Vier-Augen-Prinzip, they never book anything themselves. Resolved
   * server-side in app-shell.tsx and passed to Sidebar; direct navigation to
   * the href itself stays reachable regardless (the page shows its own
   * empty state / 403).
   */
  requiresFlag?: NavFlag;
};

export type NavFlag = "openHelperRequest" | "activeMembership";

export type Tier = "gast" | "mitglied" | "admin";

export type NavGroup = {
  title: string | null;
  minTier: Tier;
  items: NavItem[];
};

export const TIER_ORDER: Tier[] = ["gast", "mitglied", "admin"];

export function tierAtLeast(current: Tier, minTier: Tier) {
  return TIER_ORDER.indexOf(current) >= TIER_ORDER.indexOf(minTier);
}

/**
 * Whether a nav item should show for this user. Items with a `permission`
 * (currently only Administration entries) are gated by permission instead
 * of tier, so e.g. a Kassenwart (tier "mitglied") still sees "Beitragseinzug".
 * `previewingLowerTier` (a real admin previewing as mitglied/gast) still
 * hides them — the preview switcher must show exactly what that tier sees.
 */
function isItemVisible(
  item: NavItem,
  group: NavGroup,
  tier: Tier,
  permissions: ReadonlySet<string>,
  previewingLowerTier: boolean,
  flags: Readonly<Record<NavFlag, boolean>>,
) {
  if (item.requiresFlag && !flags[item.requiresFlag]) return false;
  if (item.permission) {
    if (previewingLowerTier) return false;
    if (permissions.has("admin:access")) return true;
    const required = Array.isArray(item.permission)
      ? item.permission
      : [item.permission];
    return required.some((key) => permissions.has(key));
  }
  return tierAtLeast(tier, item.minTier ?? group.minTier);
}

/**
 * `NAV_GROUPS`, gefiltert auf das, was dieser Nutzer sieht — einzige
 * Quelle der Wahrheit für Sidebar (Desktop) *und* MobileNav (#437), damit
 * beide garantiert dieselben Einträge zeigen. Gruppen ohne sichtbare
 * Einträge fallen komplett weg.
 */
export function getVisibleNavGroups(
  tier: Tier,
  permissions: ReadonlySet<string>,
  previewingLowerTier: boolean,
  flags: Readonly<Record<NavFlag, boolean>>,
): NavGroup[] {
  return NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) =>
      isItemVisible(item, group, tier, permissions, previewingLowerTier, flags),
    ),
  })).filter((group) => group.items.length > 0);
}

/**
 * Every permission that unlocks at least one Administration nav item —
 * mirrors the `permission` field below. Also used as the required
 * permission set for "Mitglieder & Einladungen" and "Einstellungen", which
 * host more than one distinct permission, and as the required set for the
 * Admin-Dashboard, which is the landing page for the whole area (see
 * requireAdminPermission calls in the matching admin/*​/page.tsx files —
 * keep those in sync with this list).
 */
export const ADMIN_PERMISSIONS = [
  "posts:public",
  "posts:internal",
  "games:manage",
  "members:manage",
  "invites:manage",
  "bank:read",
  "events:manage",
  "instagram:connect",
  "notifications:manage",
] as const;

export const MITGLIEDER_PERMISSIONS: PermissionKey[] = [
  "members:manage",
  "invites:manage",
];
export const EINSTELLUNGEN_PERMISSIONS: PermissionKey[] = [
  "games:manage",
  "instagram:connect",
  "invites:manage",
  // #388: T-Shirt-Größen-Verwaltung braucht Seitenzugriff für den Vorstand,
  // auch ohne eine der drei anderen Berechtigungen.
  "members:manage",
  // #768: Schichtgröße.
  "events:manage",
  // #784: Vereins-Bankverbindung.
  "bank:write",
];

/** Icon je NAV_GROUPS-Gruppe für die mobile Bottom-Bar (#437), geschlüsselt
 * wie `sidebar.tsx`s `collapsedGroups` (`group.title ?? "root"`). */
export const NAV_GROUP_ICONS: Record<string, LucideIcon> = {
  root: Home,
  Mitgliederbereich: Users,
  Administration: Settings,
};

export const NAV_GROUPS: NavGroup[] = [
  {
    title: null,
    minTier: "gast",
    items: [
      { label: "Startseite", href: "/", icon: Home, section: "Öffentlich" },
      {
        label: "Termine & Blog",
        href: "/news",
        icon: Newspaper,
        section: "Öffentlich",
      },
      {
        label: "Support & Spenden",
        href: "/spenden",
        icon: HeartHandshake,
        section: "Öffentlich",
      },
      {
        label: "Downloads & Rechtliches",
        href: "/downloads",
        icon: FileText,
        section: "Öffentlich",
      },
      {
        label: "Ludothek",
        href: "/ludothek",
        icon: Dice5,
        section: "Öffentlich",
      },
    ],
  },
  {
    title: "Mitgliederbereich",
    minTier: "mitglied",
    items: [
      {
        label: "Mein Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        section: "Mitgliederbereich",
      },
      {
        label: "Scanner",
        href: "/scan",
        icon: ScanLine,
        section: "Mitgliederbereich",
        requiresFlag: "activeMembership",
      },
      {
        label: "Spielergesuche",
        href: "/lfg",
        icon: Users,
        section: "Mitgliederbereich",
      },
      {
        label: "Helferplan",
        href: "/helfer",
        icon: ShieldCheck,
        section: "Mitgliederbereich",
        requiresFlag: "openHelperRequest",
      },
      {
        label: "Event-Betrieb",
        href: "/event-ausleihe",
        icon: ClipboardList,
        section: "Mitgliederbereich",
        permission: ["event:games", "event:stats"],
      },
      {
        label: "Erklärbären",
        href: "/erklaerbaeren",
        icon: GraduationCap,
        section: "Mitgliederbereich",
      },
      {
        label: "Markt & Ersatzteile",
        href: "/markt",
        icon: Tag,
        section: "Mitgliederbereich",
      },
      {
        label: "Statistiken",
        href: "/statistiken",
        icon: ChartNoAxesCombined,
        section: "Mitgliederbereich",
      },
      {
        label: "System-Updates",
        href: "/system-updates",
        icon: History,
        section: "Mitgliederbereich",
      },
      {
        label: "Mein Profil",
        href: "/profil",
        icon: UserCircle,
        section: "Mitgliederbereich",
      },
    ],
  },
  {
    title: "Administration",
    minTier: "admin",
    items: [
      {
        label: "Admin-Dashboard",
        href: "/admin",
        icon: BarChart3,
        section: "Administration",
        permission: [...ADMIN_PERMISSIONS],
      },
      {
        label: "News & Blog",
        href: "/admin/news",
        icon: Newspaper,
        section: "Administration",
        permission: ["posts:public", "posts:internal"],
        subgroup: "inhalte",
        description: "Beiträge schreiben und veröffentlichen",
      },
      {
        label: "Benachrichtigungen",
        href: "/admin/notifications",
        icon: Bell,
        section: "Administration",
        permission: "notifications:manage",
        subgroup: "inhalte",
        description: "Nachrichten an Mitglieder senden",
      },
      {
        label: "Mitglieder & Einladungen",
        href: "/admin/mitglieder",
        icon: UserCog,
        section: "Administration",
        permission: MITGLIEDER_PERMISSIONS,
        subgroup: "verein",
        description: "Mitglieder verwalten, Einladungen versenden",
      },
      {
        label: "Beitragseinzug",
        href: "/admin/bank",
        icon: Landmark,
        section: "Administration",
        permission: "bank:read",
        subgroup: "verein",
        description: "SEPA-Lastschriften und Zahlungsstatus",
      },
      {
        label: "Bestand & Inventur",
        href: "/admin/bestand",
        icon: Boxes,
        section: "Administration",
        permission: "games:manage",
        subgroup: "ludothek",
        description: "Spiele, Exemplare und Inventur",
      },
      {
        label: "Aufbewahrungseinheiten",
        href: "/admin/einheiten",
        icon: Archive,
        section: "Administration",
        permission: "games:manage",
        subgroup: "ludothek",
        description: "Kartons und Regale verwalten",
      },
      {
        label: "Ausleihen",
        href: "/admin/bestand/ausleihen",
        icon: HandHeart,
        section: "Administration",
        permission: "games:manage",
        subgroup: "ludothek",
        description: "Offene und vergangene Ausleihen",
      },
      {
        label: "Unbestätigt",
        href: "/admin/bestand/unbestaetigt",
        icon: ClipboardCheck,
        section: "Administration",
        permission: "games:manage",
        subgroup: "ludothek",
        description: "Offene, unbestätigte Übergaben",
      },
      {
        label: "Korrekturen",
        href: "/admin/bestand/korrekturen",
        icon: Wrench,
        section: "Administration",
        permission: "games:manage",
        subgroup: "ludothek",
        description: "Unvollständige Titel und Dubletten bereinigen",
      },
      {
        label: "Events & Schichten",
        href: "/admin/events",
        icon: CalendarClock,
        section: "Administration",
        permission: "events:manage",
        subgroup: "events",
        description: "Termine planen, Helfer einteilen",
      },
      {
        label: "Bring & Buy Kasse",
        href: "/admin/bringbuy",
        icon: ShoppingBasket,
        section: "Administration",
        permission: "events:manage",
        subgroup: "events",
        description: "Verkauf und Abrechnung am Event",
      },
      {
        label: "Einstellungen",
        href: "/admin/einstellungen",
        icon: Settings,
        section: "Administration",
        permission: EINSTELLUNGEN_PERMISSIONS,
      },
    ],
  },
];

/** Alle Berechtigungen, die mindestens einen Eintrag der Themengruppe
 * freischalten — Zugriffsgrenze der Eltern-Seite (`/admin/bereich/<id>`). */
export function adminSubgroupPermissions(id: NavSubgroupId): PermissionKey[] {
  const keys = NAV_GROUPS.flatMap((group) => group.items)
    .filter((item) => item.subgroup === id)
    .flatMap((item) => item.permission ?? []);
  return [...new Set(keys)];
}

/** Die für diese Berechtigungen sichtbaren Einträge einer Themengruppe. */
export function getAdminSubgroupItems(
  id: NavSubgroupId,
  permissions: ReadonlySet<string>,
) {
  const noFlags = { openHelperRequest: false, activeMembership: true };
  return getVisibleNavGroups("admin", permissions, false, noFlags)
    .flatMap((group) => group.items)
    .filter((item) => item.subgroup === id);
}
