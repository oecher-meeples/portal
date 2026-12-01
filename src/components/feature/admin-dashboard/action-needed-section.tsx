"use client";

import { useState, type ReactNode } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { cardVariants } from "@/components/ui/card";
import { Explained } from "@/components/ui/explained";
import { StatTile, UrgencyIcon } from "@/components/ui/stat-tile";
import { useLocalStorageState } from "@/components/ui/use-local-storage-state";
import { LoginLockDialog } from "@/components/feature/admin-dashboard/login-lock-dialog";
import {
  pruneIgnoredLocks,
  type ActionCard,
  type IgnoredLocks,
  type Urgency,
} from "@/lib/admin/action-needed";
import type { LoginLock } from "@/lib/auth/rate-limit-alerts";
import { cn } from "@/lib/utils/cn";

const IGNORE_STORAGE_KEY = "admin:ignored-login-locks";

/** Fertige Karten (z. B. Speicher) mit ihrer Dringlichkeit. */
export type UrgentNode = { key: string; urgency: Urgency; node: ReactNode };

/**
 * „Handlungsbedarf" im Admin-Dashboard (#858): offene Vorgänge mit Warning-
 * oder Danger-Icon, gesperrte Logins (immer Warning) und, wenn nichts offen
 * ist, eine grüne Karte.
 */
export function ActionNeededSection({
  cards,
  extras,
  loginLocks,
  coveredAreas,
}: {
  cards: ActionCard[];
  extras: UrgentNode[];
  /** Nur mit `members:manage` gefüllt. */
  loginLocks: LoginLock[];
  /** Wofür diese Session Handlungsbedarf sehen würde. */
  coveredAreas: string[];
}) {
  const [ignored, setIgnored] = useLocalStorageState<IgnoredLocks>(
    IGNORE_STORAGE_KEY,
    {},
    pruneIgnoredLocks,
  );
  const [openLock, setOpenLock] = useState<LoginLock | null>(null);
  const locks = loginLocks.filter((lock) => !(lock.email in ignored));
  const nothingOpen =
    cards.length === 0 && extras.length === 0 && locks.length === 0;

  return (
    <section className="flex flex-col gap-3" aria-label="Handlungsbedarf">
      <h2 className="font-serif text-lg font-bold">Handlungsbedarf</h2>
      {nothingOpen ? (
        <Explained
          className="block"
          text={`Kein Handlungsbedarf bei: ${coveredAreas.join(", ")}.`}
        >
          <button
            type="button"
            className={cn(
              cardVariants({ size: "sm" }),
              "w-full flex-row items-center gap-2 border-emerald-500/50 bg-emerald-500/10 text-left text-sm font-medium",
            )}
          >
            <CircleCheck className="size-5 text-emerald-600" aria-hidden />
            Kein Handlungsbedarf
          </button>
        </Explained>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => (
            <StatTile
              key={card.key}
              label={card.label}
              value={card.count}
              href={card.href}
              urgency={card.urgency}
            />
          ))}
          {extras.map((extra) => (
            <div key={extra.key} className="flex flex-col gap-1">
              <UrgencyIcon urgency={extra.urgency} />
              {extra.node}
            </div>
          ))}
          {locks.length > 0 && (
            <div className={cardVariants({ variant: "warning" })}>
              <p className="flex items-center gap-2 text-xs font-medium tracking-wider uppercase">
                <UrgencyIcon urgency="warning" />
                Gesperrte Logins
              </p>
              <ul className="flex flex-col gap-1.5">
                {locks.map((lock) => (
                  <li key={lock.email}>
                    <button
                      type="button"
                      className="hover:brand-underline flex w-full items-center gap-2 text-left text-sm"
                      onClick={() => setOpenLock(lock)}
                    >
                      <TriangleAlert className="size-3.5" aria-hidden />
                      {lock.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      {openLock && (
        <LoginLockDialog
          lock={openLock}
          onClose={() => setOpenLock(null)}
          onIgnore={() => {
            setIgnored((current) => ({
              ...current,
              [openLock.email]: Date.now(),
            }));
            setOpenLock(null);
          }}
        />
      )}
    </section>
  );
}
