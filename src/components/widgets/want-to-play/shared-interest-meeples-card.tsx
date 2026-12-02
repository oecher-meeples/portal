"use client";

import type { ReactNode } from "react";
import { CountAccordionCard } from "@/components/ui/count-accordion-card";
import { MeepleAvatar } from "@/components/entities/meeple-avatar";
import { MeepleContactDialog } from "@/components/widgets/contact/meeple-contact-dialog";
import type { SharedInterestMeeple } from "@/lib/ludothek/shared-interest-meeples";

/** „(X) Meeple möchten das spielen" auf der Spieledetailseite (#632-Folge) —
 * zugeklapptes Akkordeon, aufgeklappt ein Grid aus Profilbild und Name, der
 * den Kontakt-Dialog öffnet. Nur eingeloggten Meeple gezeigt (der Aufrufer
 * übergibt die Liste nur dann); ohne Einträge rendert die Karte nichts. */
export function SharedInterestMeeplesCard({
  meeples,
  singularLabel,
  pluralLabel,
  action,
  showWhenEmpty = false,
}: {
  meeples: SharedInterestMeeple[];
  /** Text hinter dem Zähler-Badge bei genau einem Meeple. */
  singularLabel: string;
  /** Text hinter dem Zähler-Badge bei mehreren Meeple. */
  pluralLabel: string;
  /** Button oben rechts im aufgeklappten Bereich. */
  action?: ReactNode;
  /** Auch ohne Einträge zeigen — nötig, wenn `action` die erste Markierung
   * setzen soll. */
  showWhenEmpty?: boolean;
}) {
  if (meeples.length === 0 && !showWhenEmpty) return null;
  const label = meeples.length === 1 ? singularLabel : pluralLabel;

  return (
    <CountAccordionCard count={meeples.length} label={label}>
      {action && <div className="mb-3 flex justify-end">{action}</div>}
      {meeples.length === 0 && (
        <p className="text-muted-foreground text-sm">Noch niemand.</p>
      )}
      <SharedInterestMeeplesGrid meeples={meeples} />
    </CountAccordionCard>
  );
}

/** Profilbild (nur mit hinterlegtem Bild) mit dem Namen darunter je Meeple; der
 * Name bricht um, statt abgeschnitten zu werden, und die Einträge stehen vertikal zentriert (#961). Der Name öffnet den Kontakt-Dialog (bei fehlenden Freigaben mit dem Hinweis
 * „Keine Kontaktdaten freigegeben“). Die Seiten sind nur für Meeples
 * zugänglich, Bilder sind dort immer sichtbar (#961). */
export function SharedInterestMeeplesGrid({
  meeples,
}: {
  meeples: SharedInterestMeeple[];
}) {
  return (
    <ul className="flex flex-wrap items-center gap-4">
      {meeples.map((meeple) => (
        <li
          key={meeple.meepleId}
          className="flex w-20 flex-col items-center gap-1.5 text-center"
        >
          <MeepleAvatar
            name={meeple.name}
            profilePictureUrl={meeple.profilePictureUrl}
            profilePictureVisibility={meeple.profilePictureVisibility}
            viewer={{ kind: "meeple" }}
            size="lg"
            hideWithoutPicture
          />
          <MeepleContactDialog
            name={meeple.name}
            meepleId={meeple.meepleId}
            className="w-full min-w-0 text-center text-sm break-words"
          />
        </li>
      ))}
    </ul>
  );
}
