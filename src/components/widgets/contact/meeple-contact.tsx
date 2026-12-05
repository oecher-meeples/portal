"use client";

import Link from "next/link";
import type { ProfilePictureVisibility } from "@prisma/client";
import { ContactDialog } from "@/components/entities/contact-dialog";
import { MeepleAvatar } from "@/components/entities/meeple-avatar";
import type { AvatarSize } from "@/components/ui/avatar";
import { cn } from "@/lib/utils/cn";
import { fetchContactDialogMeeple } from "@/lib/members/contact-dialog";
import type { ContactDialogMeeple } from "@/lib/members/contact";

/**
 * Eine Person mit Profilbild und/oder Anzeigename (#962). Klick auf Bild und
 * Name löst dieselbe Aktion aus: den Kontakt-Dialog mit Bild und
 * Kontaktmöglichkeiten. Die eine Stelle für alle Anzeigen von Bild und Name
 * eines Meeples statt `MeepleAvatar` plus `ContactDialog` pro Aufrufstelle.
 *
 * Kontaktquelle (genau eine):
 * - `meepleId`: Kontaktdaten werden erst beim Öffnen nachgeladen.
 * - `contact`: bereits geladen (z. B. Gast-Bereich mit eigener
 *   Sichtbarkeitsprüfung); ohne Kontaktkanal und Profil bleibt der Eintrag
 *   nicht klickbar.
 * - keine: Bild (mit Vergrößern-Dialog) und Name bleiben ohne Kontakt; mit
 *   `href` ist der Name ein Link (z. B. Profil ohne eigenes Meeple).
 */
export function MeepleContact({
  name,
  displayName = name,
  profilePictureUrl,
  profilePictureVisibility,
  meepleId,
  contact,
  href,
  orientation = "horizontal",
  showImage = true,
  showName = true,
  size = "md",
  hideWithoutPicture = false,
  className,
  nameClassName,
}: {
  name: string;
  /** Gekürzte Beschriftung; Dialog und Bild nutzen weiter `name` (#1053). */
  displayName?: string;
  profilePictureUrl: string | null;
  /** Mit Freigabe wird das Bild für Meeples geprüft; ohne gilt die URL als
   * bereits serverseitig geprüft. */
  profilePictureVisibility?: ProfilePictureVisibility;
  meepleId?: string;
  contact?: ContactDialogMeeple;
  href?: string;
  orientation?: "horizontal" | "vertical";
  showImage?: boolean;
  showName?: boolean;
  size?: AvatarSize;
  hideWithoutPicture?: boolean;
  className?: string;
  nameClassName?: string;
}) {
  const clickable = Boolean(meepleId || contact);
  const layout = cn(
    orientation === "vertical"
      ? "flex flex-col items-center gap-1.5 text-center"
      : "inline-flex min-w-0 items-center gap-1.5",
    className,
  );
  const image = showImage && (
    <MeepleAvatar
      name={name}
      profilePictureUrl={profilePictureUrl}
      profilePictureVisibility={profilePictureVisibility}
      viewer={profilePictureVisibility ? { kind: "meeple" } : undefined}
      size={size}
      hideWithoutPicture={hideWithoutPicture}
      zoomable={!clickable}
    />
  );
  const label = showName && (
    <span
      className={cn(
        "min-w-0",
        clickable && "group-hover:brand-underline",
        nameClassName,
      )}
    >
      {displayName}
    </span>
  );
  const content = (
    <>
      {image}
      {label}
    </>
  );

  if (meepleId) {
    return (
      <ContactDialog
        name={name}
        meepleId={meepleId}
        loadMeeple={fetchContactDialogMeeple}
        className={layout}
      >
        {content}
      </ContactDialog>
    );
  }
  if (contact) {
    return (
      <ContactDialog name={name} meeple={contact} className={layout}>
        {content}
      </ContactDialog>
    );
  }
  return (
    <span className={layout}>
      {image}
      {showName &&
        (href ? (
          <Link href={href} className={cn("link-brand", nameClassName)}>
            {displayName}
          </Link>
        ) : (
          label
        ))}
    </span>
  );
}
