"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Sidebar, PINNED_STORAGE_KEY } from "@/components/layout/sidebar";
import { NotificationBanner } from "@/components/layout/notification-banner";
import { VersionInfo } from "@/components/layout/version-info";
import { useLocalStorageState } from "@/components/ui/use-local-storage-state";
import { cn } from "@/lib/utils/cn";
import type { NavFlag, Tier } from "@/lib/utils/nav-config";
import type { ActiveNotification } from "@/lib/notifications/types";
import type { AppVersion } from "@/lib/utils/app-version";

/**
 * Hält den Sidebar-Pin-Zustand als einzige Quelle der Wahrheit (#471) —
 * `Sidebar` selbst und `main`s Content-Margin brauchen denselben Wert, ein
 * `useLocalStorageState`-Aufruf je Komponente würde nicht synchron bleiben
 * (`localStorage` löst kein Re-Render in anderen Komponenten aus). Bei
 * aktivem Pin wechselt `main` auf `md`/`lg` von `ml-16` auf `ml-64` — exakt
 * dieselbe Breite, die `Sidebar` dann auch tatsächlich einnimmt (Attached-
 * statt Overlay-Zustand). Ab `xl` bleibt es unverändert bei `ml-64`,
 * unabhängig vom Pin (dort ist die Sidebar ohnehin dauerhaft ausgeklappt,
 * der Pin-Button ausgeblendet).
 */
export function SidebarShell({
  tier,
  realTier,
  permissions,
  flags,
  notifications,
  version,
  children,
}: {
  tier: Tier;
  realTier: Tier;
  permissions: readonly string[];
  flags: Readonly<Record<NavFlag, boolean>>;
  notifications: ActiveNotification[];
  version?: AppVersion | null;
  children: ReactNode;
}) {
  const [pinned, setPinned] = useLocalStorageState(PINNED_STORAGE_KEY, false);
  const isLogin = usePathname() === "/login";

  return (
    <>
      <Sidebar
        tier={tier}
        realTier={realTier}
        permissions={permissions}
        flags={flags}
        pinned={pinned}
        onTogglePinned={() => setPinned(!pinned)}
      />
      {/* pt-[5.5rem]/sm:pt-24: header (h-16 = 4rem) + the block's own py-6/sm:py-8 top inset,
          since the header is fixed and no longer pushes this block down via normal flow. */}
      {/* Width cap lives on each page now via PageContainer (#398) — routes
          differ (e.g. Ludothek uses "wide"), so AppShell no longer forces
          one globally. */}
      {/* ml folgt der Sidebar-Breite (#336, #471): < md ausgeblendet (keine
          Margin), md–lg Icon-only (w-16) außer bei aktivem Pin (dann w-64,
          Attached-Zustand), ab xl immer w-64. pb (< md): Platz für die fixed
          MobileNav-Bottom-Bar (#437), die bis exakt md sichtbar ist.
          #587: im Fokusmodus (nur < md) sind Header und Bottom-Bar
          ausgeblendet, beide Abstände entfallen (`!`, damit `sm:pt-24`
          nicht gewinnt). */}
      <main
        className={cn(
          "focus-mode:pt-4! focus-mode:pb-4! flex min-w-0 flex-1 flex-col px-4 pt-[5.5rem] pb-20 sm:px-8 sm:pt-24 md:pb-8 xl:ml-64",
          pinned ? "md:ml-64" : "md:ml-16",
        )}
      >
        {/* Eigener Block, damit der Seiteninhalt nicht selbst zum Flex-Item
            wird (`mx-auto`-Container würden sonst schrumpfen). */}
        <div>
          {/* #339: oberhalb der Seiten-Headline, auf jeder Seite — main ist
              der einzige Ort, durch den jede Seite läuft. */}
          <NotificationBanner notifications={notifications} />
          {children}
        </div>
        {/* #1022: `mt-auto` drückt die Version bei kurzen Seiten an den
            unteren Bildschirmrand, sonst folgt sie dem Content. */}
        {version && (
          <VersionInfo
            version={version}
            className={isLogin ? "mt-8 text-center" : "mt-auto pt-8 text-right"}
          />
        )}
        {/* Scroll buffer: lets page content scroll clear of the viewport
            bottom. Nur noch auf der Anmeldeseite — anderswo würde er die
            Version vom unteren Rand wegschieben (#1022). */}
        {isLogin && <div aria-hidden className="h-[20vh]" />}
      </main>
    </>
  );
}
