"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, LogOut, type LucideIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import {
  DialogOverlay,
  DialogPortal,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { ProfileLink } from "@/components/layout/profile-link";
import { useSignOut } from "@/components/layout/use-sign-out";
import { PreviewTierSwitcher } from "@/components/feature/admin-preview-tier/preview-tier-switcher";
import {
  getVisibleNavGroups,
  NAV_GROUP_ICONS,
  type NavFlag,
  type Tier,
} from "@/lib/utils/nav-config";
import { buildNavEntries, findActiveNavHref } from "@/lib/utils/nav-groups";
import { cn } from "@/lib/utils/cn";
import { NAV_ACTIVE_BG, NAV_ACTIVE_ITEM } from "./nav-active";

/**
 * Mobile Bottom-Bar (#437) für `< sm` — dort ist die Sidebar komplett
 * ausgeblendet. Ein Icon je `NAV_GROUPS`-Gruppe (leere Gruppen fallen über
 * `getVisibleNavGroups` bereits weg); Tippen öffnet ein von unten
 * eingeblendetes Bottom-Sheet mit genau den Einträgen, die die Desktop-
 * Sidebar für diesen Nutzer in derselben Gruppe zeigen würde — dieselbe
 * Sichtbarkeitslogik, kein Parallelregelwerk. Eigene, schlanke Popup-
 * Variante statt der zentrierten `DialogContent` (kein fertiger Sheet-
 * Baustein vorhanden, s. Issue) — analog zu `ui/dialog.tsx` aufgebaut.
 */
export function MobileNav({
  tier,
  realTier,
  permissions,
  flags,
  user,
}: {
  tier: Tier;
  realTier: Tier;
  permissions: readonly string[];
  flags: Readonly<Record<NavFlag, boolean>>;
  user: { name: string; meepleId: string } | null;
}) {
  const pathname = usePathname();
  const signOut = useSignOut();
  const previewingLowerTier = realTier === "admin" && tier !== "admin";
  const groups = getVisibleNavGroups(
    tier,
    new Set(permissions),
    previewingLowerTier,
    flags,
  );
  const activeHref = findActiveNavHref(pathname, groups);
  const [openGroup, setOpenGroup] = useState<string | null>(null);

  return (
    <nav
      aria-label="Hauptnavigation"
      className="bg-sidebar text-sidebar-foreground focus-mode:hidden fixed inset-x-0 bottom-0 z-[60] flex h-16 border-t md:hidden"
    >
      {groups.map((group, index) => {
        const key = group.title ?? "root";
        const Icon = NAV_GROUP_ICONS[key];
        const active = buildNavEntries(group.items).some((entry) =>
          entry.kind === "item"
            ? entry.item.href === activeHref
            : entry.subgroup.href === activeHref ||
              entry.items.some((item) => item.href === activeHref),
        );
        return (
          <DialogPrimitive.Root
            key={key}
            open={openGroup === key}
            onOpenChange={(open) => setOpenGroup(open ? key : null)}
          >
            <DialogPrimitive.Trigger
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 font-medium transition-colors",
                active
                  ? "text-sidebar-foreground"
                  : "text-sidebar-foreground/70",
              )}
            >
              <span
                className={cn(
                  "flex items-center justify-center rounded-md px-3 py-1",
                  active && NAV_ACTIVE_BG,
                )}
              >
                <Icon className="size-5 shrink-0" />
              </span>
              {/* Icon bleibt fest `size-5` — bei Platzmangel (schmale
                  Displays, 3 Icons teilen sich die Breite) schrumpft
                  stattdessen nur die Schrift stufenlos per `clamp()` statt
                  umzubrechen oder abgeschnitten zu werden. */}
              <span className="max-w-full truncate text-[clamp(0.5625rem,2.8vw,0.75rem)]">
                {group.title ?? "Öffentlich"}
              </span>
            </DialogPrimitive.Trigger>
            <DialogPortal>
              <DialogOverlay />
              <DialogPrimitive.Popup
                data-slot="dialog-content"
                className="bg-popover text-popover-foreground ring-foreground/10 data-open:animate-in data-open:slide-in-from-bottom data-closed:animate-out data-closed:slide-out-to-bottom fixed inset-x-0 bottom-16 z-50 flex max-h-[calc(70vh-4rem)] flex-col gap-1 overflow-x-hidden rounded-t-xl p-3 text-sm ring-1 duration-150 outline-none"
              >
                {/* Preview-Tier-Switcher, Anmelden/Profil/Abmelden und
                    Theme-Umschalter sind im Header `< md` ausgeblendet
                    (#582, dort sonst Überlauf). Landen hier in der ersten
                    Gruppe statt an anderer Stelle in der Bottom-Bar selbst
                    zu leben, da es kein eigenes viertes Icon dafür geben
                    soll. Beide Zeilen rechtsbündig. */}
                {index === 0 && realTier === "admin" && (
                  <div className="flex justify-end px-2 pb-1">
                    <PreviewTierSwitcher
                      tier={tier}
                      className="flex"
                      labelClassName="inline"
                    />
                  </div>
                )}
                {index === 0 && (
                  <div className="flex items-center justify-end gap-3 px-2 pb-1">
                    {user ? (
                      <>
                        <ProfileLink
                          user={user}
                          onNavigate={() => setOpenGroup(null)}
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          className="shrink-0 gap-1.5"
                          onClick={() => {
                            setOpenGroup(null);
                            void signOut();
                          }}
                        >
                          <LogOut className="size-4" />
                          Abmelden
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        render={
                          <Link
                            href="/login"
                            onClick={() => setOpenGroup(null)}
                          >
                            <LogIn className="size-4" />
                            Anmelden
                          </Link>
                        }
                      />
                    )}
                    <ThemeToggle />
                  </div>
                )}
                <DialogTitle className="px-2 py-1.5 text-xs font-bold tracking-wider uppercase">
                  {group.title ?? "Öffentlich"}
                </DialogTitle>
                <div className="overflow-y-auto">
                  {buildNavEntries(group.items).map(
                    (entry, entryIndex, all) => {
                      const close = () => setOpenGroup(null);
                      if (entry.kind === "item") {
                        return (
                          <div key={entry.item.href}>
                            {all[entryIndex - 1]?.kind === "subgroup" && (
                              <hr className="my-1" />
                            )}
                            <MobileNavLink
                              {...entry.item}
                              active={entry.item.href === activeHref}
                              onNavigate={close}
                            />
                          </div>
                        );
                      }
                      const { subgroup } = entry;
                      const childActive = entry.items.some(
                        (item) => item.href === activeHref,
                      );
                      return (
                        <div key={subgroup.id}>
                          <hr className="my-1" />
                          {/* #803: Gruppenname waagerecht links (zugleich Link
                            auf die Eltern-Seite), Kinder rechts untereinander. */}
                          <div className="grid grid-cols-[5.5rem_1fr] items-start gap-x-1">
                            <Link
                              href={subgroup.href}
                              onClick={close}
                              className={cn(
                                "flex min-h-11 items-center gap-1 rounded-md px-3 text-sm font-semibold underline decoration-dotted underline-offset-4 transition-colors",
                                subgroup.href === activeHref
                                  ? `${NAV_ACTIVE_ITEM} text-foreground`
                                  : childActive
                                    ? "text-foreground"
                                    : "text-foreground/80 hover:bg-accent hover:text-accent-foreground",
                              )}
                            >
                              {subgroup.label}
                            </Link>
                            <div className="min-w-0">
                              {entry.items.map((item) => (
                                <MobileNavLink
                                  key={item.href}
                                  {...item}
                                  active={item.href === activeHref}
                                  onNavigate={close}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    },
                  )}
                  {/* #803: Verlauf am unteren Rand — zeigt auf niedrigen
                      Displays, dass die Liste weiterläuft. */}
                  <div
                    aria-hidden
                    className="from-popover pointer-events-none sticky bottom-0 h-6 bg-gradient-to-t to-transparent"
                  />
                </div>
              </DialogPrimitive.Popup>
            </DialogPortal>
          </DialogPrimitive.Root>
        );
      })}
    </nav>
  );
}

function MobileNavLink({
  href,
  label,
  icon: Icon,
  active,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      className={cn(
        "flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 font-medium transition-colors",
        active
          ? `${NAV_ACTIVE_ITEM} text-foreground`
          : "text-foreground/80 hover:bg-accent hover:text-accent-foreground",
      )}
    >
      <Icon className="size-4 shrink-0" />
      {label}
    </Link>
  );
}
