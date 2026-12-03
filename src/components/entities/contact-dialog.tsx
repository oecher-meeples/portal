"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ExternalLinkIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MeepleAvatar } from "@/components/entities/meeple-avatar";
import {
  ContactChannelsList,
  hasAnyContactChannel,
} from "@/components/entities/contact-channels-list";
import { cn } from "@/lib/utils/cn";
import type { ContactDialogMeeple } from "@/lib/members/contact";

/**
 * Eigenständiger, wiederverwendbarer Kontakt-Dialog — gehört zu keinem
 * Feature, wird von überall importiert, wo eine Person
 * dargestellt wird (LFG-Teilnehmerliste, Ludothek-Standortkette,
 * Markt-Karten, Ersatzteile, …). Zeigt beim Öffnen groß und zentriert das
 * Profilbild (Fallback: Initiale) und darunter jede hinterlegte
 * Kontaktmöglichkeit.
 *
 * Zwei Eingabewege, damit keine Aufrufstelle die Sichtbarkeitsprüfung
 * (#389) oder `getContactLinks()` selbst nachbauen muss:
 * - `meeple`: die Aufrufstelle hat die Daten bereits geladen (z. B. eine
 *   Server-Komponente mit eigenem Betrachter-Kontext wie dem
 *   Gast-Bereich) — `toContactDialogMeeple()` aus `lib/members/contact.ts`
 *   baut die passende Form.
 * - `meepleId` + `loadMeeple`: die Aufrufstelle kennt nur die Id; der Dialog
 *   ruft die übergebene Ladefunktion erst beim Öffnen auf. Die Entity selbst
 *   beschafft keine Daten — die Fachanbindung (`fetchContactDialogMeeple()`)
 *   steckt in `widgets/contact/meeple-contact-dialog.tsx`.
 *
 * `name` bleibt in beiden Fällen ein eigenes Pflicht-Prop: der Trigger
 * braucht ihn schon vor dem (im `meepleId`-Fall erst beim Öffnen
 * passierenden) Laden.
 */
export function ContactDialog({
  name,
  meeple,
  meepleId,
  loadMeeple,
  className,
  children,
}: {
  name: string;
  className?: string;
  /** Inhalt des Auslösers statt des Namens, z. B. Bild und Name (#962). */
  children?: ReactNode;
} & (
  | { meeple: ContactDialogMeeple; meepleId?: never; loadMeeple?: never }
  | {
      meeple?: never;
      meepleId: string;
      loadMeeple: (meepleId: string) => Promise<ContactDialogMeeple | null>;
    }
)) {
  const [loaded, setLoaded] = useState<ContactDialogMeeple | null>(
    meeple ?? null,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleOpenChange(open: boolean) {
    if (!open || loaded || !meepleId || !loadMeeple || loading) return;
    setLoading(true);
    setError(null);
    try {
      const result = await loadMeeple(meepleId);
      if (result) {
        setLoaded(result);
      } else {
        setError("Kontaktdaten konnten nicht geladen werden.");
      }
    } catch {
      setError("Kontaktdaten konnten nicht geladen werden.");
    } finally {
      setLoading(false);
    }
  }

  const contact = loaded?.contact;
  const hasAnyContact = hasAnyContactChannel(contact);

  // Nur im meeple-Fall schon vorab bekannt — vermeidet einen Dialog, der
  // beim Öffnen ohnehin nichts zu zeigen hätte. Im meepleId-Fall steht das
  // erst nach dem Laden fest, dort bleibt der Trigger immer klickbar.
  if (meeple && !hasAnyContact && !meeple.profileHref) {
    return <span className={className}>{children ?? name}</span>;
  }

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <button
            type="button"
            className={cn(
              children ? "group" : "hover:brand-underline",
              className,
            )}
          >
            {children ?? name}
          </button>
        }
      />
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <MeepleAvatar
            name={name}
            profilePictureUrl={loaded?.profilePictureUrl ?? null}
            size="xxxl"
            className="mx-auto"
            hideWithoutPicture
            zoomable={false}
          />
          <DialogTitle className="text-center">{name} kontaktieren</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          {loaded?.profileHref && (
            <Button
              variant="outline"
              className="gap-1.5"
              render={
                <Link href={loaded.profileHref}>
                  <ExternalLinkIcon className="size-4" />
                  Profil ansehen
                </Link>
              }
            />
          )}
          {loading && (
            <p className="text-muted-foreground text-center text-sm">
              Lade Kontaktdaten …
            </p>
          )}
          {error && (
            <p className="text-destructive text-center text-sm">{error}</p>
          )}
          {contact && <ContactChannelsList contact={contact} />}
          {loaded && !hasAnyContact && !error && (
            <p className="text-muted-foreground text-center text-sm">
              Keine Kontaktdaten freigegeben. Sprich den Meeple das nächste Mal
              einfach an.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
