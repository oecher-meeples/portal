"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Pin, PinOff } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  getVisibleNavGroups,
  type NavFlag,
  type Tier,
} from "@/lib/utils/nav-config";
import { buildNavEntries, findActiveNavHref } from "@/lib/utils/nav-groups";
import { cn } from "@/lib/utils/cn";
import { NAV_ACTIVE_ITEM } from "./nav-active";

/** Persistiert, ob der Meeple die auf `md`–`lg` sonst nur bei Hover/Fokus
 * ausklappende Sidebar (#336) dauerhaft in voller Breite fixiert hat.
 * Client-seitig only — kein Server-State nötig. Exportiert, damit
 * `user-menu.tsx` beim Logout denselben Key räumt (#472), statt ihn ein
 * zweites Mal als Literal zu hinterlegen. */
export const PINNED_STORAGE_KEY = "sidebar-pinned";

export function Sidebar({
  tier,
  realTier,
  permissions,
  flags,
  pinned,
  onTogglePinned,
}: {
  tier: Tier;
  realTier: Tier;
  permissions: readonly string[];
  flags: Readonly<Record<NavFlag, boolean>>;
  /** (#471) Von `SidebarShell` gehalten statt lokal — `main`s Content-Margin
   * braucht denselben Wert, um bei aktivem Pin auf `md`/`lg` mitzuwandern
   * (Attached- statt Overlay-Zustand). Ein zweiter, unabhängiger
   * `useLocalStorageState`-Aufruf hier würde nicht mit dem in `main`
   * synchron bleiben — `localStorage` selbst löst kein Re-Render aus. */
  pinned: boolean;
  onTogglePinned: () => void;
}) {
  const pathname = usePathname();
  const previewingLowerTier = realTier === "admin" && tier !== "admin";
  const groups = getVisibleNavGroups(
    tier,
    new Set(permissions),
    previewingLowerTier,
    flags,
  );
  const activeHref = findActiveNavHref(pathname, groups);
  const [collapsedGroups, setCollapsedGroups] = useState<
    Record<string, boolean>
  >({});

  // Nur sichtbar/lesbar, wenn die Sidebar tatsächlich ausgeklappt ist:
  // dauerhaft ab xl, sonst bei Pin, Hover oder Tastatur-Fokus auf md–lg.
  const expandedFlex = cn(
    "hidden xl:flex",
    "md:group-hover:flex md:group-focus-within:flex",
    pinned && "md:flex",
  );
  const expandedInline = cn(
    "hidden xl:inline",
    "md:group-hover:inline md:group-focus-within:inline",
    pinned && "md:inline",
  );
  // Kinder einer Themengruppe (#802) nur eingerückt, wenn die Sidebar
  // ausgeklappt ist — eingeklappt zeigt sie nur Icons in einer Spalte.
  const expandedIndent = cn(
    "xl:ml-4",
    "md:group-hover:ml-4 md:group-focus-within:ml-4",
    pinned && "md:ml-4",
  );
  const PinIcon = pinned ? PinOff : Pin;

  return (
    <aside
      className={cn(
        "bg-sidebar text-sidebar-foreground group fixed inset-y-0 top-16 left-0 z-20 hidden flex-col gap-2 overflow-x-hidden overflow-y-auto border-r px-3 py-6 transition-[width] duration-150 md:flex md:w-16 xl:w-64",
        !pinned && "md:focus-within:w-64 md:hover:w-64",
        pinned && "md:w-64",
      )}
    >
      <button
        type="button"
        onClick={onTogglePinned}
        className={cn(
          "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground mb-2 flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors xl:hidden",
          pinned && `${NAV_ACTIVE_ITEM} text-sidebar-foreground`,
        )}
      >
        <PinIcon className="size-4 shrink-0" />
        <span className={expandedInline}>
          {pinned ? "Angeheftet" : "Anheften"}
        </span>
      </button>
      <nav className="flex flex-col gap-2">
        {groups.map((group, index) => {
          const key = group.title ?? "root";
          const isCollapsed = collapsedGroups[key];

          return (
            <div
              key={key}
              className={cn(
                "flex flex-col gap-1",
                group.title &&
                  index > 0 &&
                  "border-sidebar-border mt-2 border-t pt-3",
              )}
            >
              {group.title && (
                <button
                  type="button"
                  onClick={() =>
                    setCollapsedGroups((prev) => ({
                      ...prev,
                      [key]: !prev[key],
                    }))
                  }
                  className={cn(
                    "text-sidebar-foreground hover:bg-sidebar-accent w-full items-center justify-between rounded-md px-3 py-1.5 text-xs font-bold tracking-wider uppercase transition-colors",
                    expandedFlex,
                  )}
                >
                  {group.title}
                  <ChevronDown
                    className={cn(
                      "size-3.5 transition-transform",
                      isCollapsed && "-rotate-90",
                    )}
                  />
                </button>
              )}
              {!isCollapsed &&
                buildNavEntries(group.items).map(
                  (entry, entryIndex, entries) => {
                    if (entry.kind === "item") {
                      return (
                        <Fragment key={entry.item.href}>
                          {entries[entryIndex - 1]?.kind === "subgroup" && (
                            <hr className="border-sidebar-border my-1" />
                          )}
                          <SidebarLink
                            {...entry.item}
                            active={entry.item.href === activeHref}
                            labelClass={expandedInline}
                          />
                        </Fragment>
                      );
                    }
                    const { subgroup } = entry;
                    const childActive = entry.items.some(
                      (item) => item.href === activeHref,
                    );
                    return (
                      <div
                        key={subgroup.id}
                        className="border-sidebar-border mt-1 flex flex-col gap-1 border-t pt-2"
                      >
                        <SidebarLink
                          label={subgroup.label}
                          href={subgroup.href}
                          icon={subgroup.icon}
                          active={subgroup.href === activeHref}
                          labelClass={expandedInline}
                          className={cn(
                            "font-semibold",
                            childActive && "text-sidebar-foreground",
                          )}
                        />
                        {entry.items.map((item) => (
                          <SidebarLink
                            key={item.href}
                            {...item}
                            active={item.href === activeHref}
                            labelClass={expandedInline}
                            className={expandedIndent}
                          />
                        ))}
                      </div>
                    );
                  },
                )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}

function SidebarLink({
  href,
  label,
  icon: Icon,
  active,
  labelClass,
  className,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  labelClass: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
        active
          ? `${NAV_ACTIVE_ITEM} text-sidebar-foreground`
          : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        className,
      )}
    >
      <Icon className="size-4 shrink-0" />
      <span className={labelClass}>{label}</span>
    </Link>
  );
}
