"use client";

import Link from "next/link";
import { Card, CardTitle } from "@/components/ui/card";
import { CARD_HOVER_CLASS } from "@/components/ui/card-hover";
import { CardClickAffordance } from "@/components/ui/card-click-affordance";
import { StatValue } from "@/components/ui/stat-tile";
import { cn } from "@/lib/utils/cn";
import {
  PrivateCollectionDialogHost,
  usePrivateCollectionDialog,
} from "@/components/widgets/private-collection/private-collection-dialog-host";
import type { OwnPrivateCollectionDialogData } from "@/lib/ludothek/own-private-collection-dialog-data";
import { summarisePrivateCollection } from "@/lib/ludothek/private-collection-summary";

/** Card „Meine Spiele“ auf dem Dashboard (#927): importierte BGG-Spiele und
 * davon „for trade“ (bei 0 ausgeblendet). Klick öffnet denselben Dialog wie
 * die Profilkarte „Meine privaten Spiele“. Ohne Import liegt ein graues
 * Overlay mit Hinweis darüber, was ein BGG-Import freischaltet. */
export function MyGamesCard({
  data,
  className,
}: {
  data: OwnPrivateCollectionDialogData;
  className?: string;
}) {
  const { openDialog, dialogProps } = usePrivateCollectionDialog();
  const { importedCount, forTradeCount } = summarisePrivateCollection(
    data.entries,
  );
  const clickable = importedCount > 0;

  return (
    <Card
      className={cn("relative block", clickable && CARD_HOVER_CLASS, className)}
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      onClick={clickable ? openDialog : undefined}
      onKeyDown={
        clickable
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openDialog();
              }
            }
          : undefined
      }
    >
      {clickable && <CardClickAffordance />}
      <CardTitle>Meine Spiele</CardTitle>
      <div className="mt-4 flex flex-wrap gap-x-8 gap-y-3">
        <div>
          <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
            Aus BGG importiert
          </p>
          <StatValue>{importedCount}</StatValue>
        </div>
        {forTradeCount > 0 && (
          <div>
            <p className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
              davon „For Trade“
            </p>
            <StatValue>{forTradeCount}</StatValue>
          </div>
        )}
      </div>

      {!clickable && (
        <div className="bg-background/85 absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-[inherit] p-4 text-center text-sm backdrop-blur-[1px]">
          <p>
            Ein BGG-Import schaltet weitere Funktionen frei: deine Wunschliste
            „Das möchte ich spielen“ mit Gesuchs-Abgleich, die „For Trade“-Liste
            und private Leihangebote bei Events.
          </p>
          <Link href="/profil" className="link-brand font-medium">
            Zum Import im Profil →
          </Link>
        </div>
      )}

      <PrivateCollectionDialogHost dialogProps={dialogProps} data={data} />
    </Card>
  );
}
