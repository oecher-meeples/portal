import type { ReactNode } from "react";
import { StatusPill } from "@/components/ui/status-pill";
import { PageTitle } from "@/components/ui/page-title";
import { EYEBROW_CLASS } from "@/components/ui/icon-badge";

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
  media,
  inDevelopment,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  action?: ReactNode;
  /** Optionales Element links neben Eyebrow+Titel (z. B. ein Profilbild) —
   * vertikal zentriert neben diesem Block, unabhängig von `description`
   * darunter. Fachfrei: nur ein Slot, kein Bild-Wissen hier. Eigene feste
   * Größe bringt der Aufrufer mit (kein `items-stretch` hier — bei einem
   * `<img>` mit `aspect-square` ist das Stretch/Aspect-Ratio-Zusammenspiel
   * über Browser hinweg unzuverlässig und kann größer als der Textblock
   * werden). */
  media?: ReactNode;
  /** Zeigt neben dem Titel den „In Entwicklung“-Hinweis (#799). */
  inDevelopment?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-4">
        {media}
        {/* #408: flex-1/min-w-0 nötig, damit dieser Block die volle
         * verfügbare Breite einnimmt — sonst hat justify-between weiter
         * unten keinen Raum, um `action` an den rechten Rand zu schieben. */}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <p className={EYEBROW_CLASS}>{eyebrow}</p>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <PageTitle>{title}</PageTitle>
              {inDevelopment && (
                <StatusPill label="In Entwicklung" tone="negative" />
              )}
            </div>
            {action}
          </div>
        </div>
      </div>
      {description && (
        <p className="text-muted-foreground max-w-2xl">{description}</p>
      )}
    </div>
  );
}
