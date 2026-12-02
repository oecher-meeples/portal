import { MapPin } from "lucide-react";
import { LinkifiedText } from "@/components/ui/linkified-text";
import { mapsSearchUrl } from "@/lib/utils/maps-url";

/** Ort eines Termins als externer Link zur Google-Maps-Suche (#1007). Enthält
 * der Ort selbst eine `http`/`https`-Adresse (z. B. ein Videotreffen), zeigt
 * der Link dorthin statt auf eine Kartensuche. `relative z-10` plus
 * `pointer-events-auto`: auch in Karten mit Overlay-Link anklickbar. */
export function LocationLink({ location }: { location: string }) {
  if (/https?:\/\//i.test(location)) {
    return (
      <span className="wrap-break-word">
        <LinkifiedText text={location} />
      </span>
    );
  }
  return (
    <a
      href={mapsSearchUrl(location)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${location} in Google Maps öffnen`}
      className="link-brand pointer-events-auto relative z-10 inline-flex w-fit items-start gap-1 wrap-break-word"
    >
      <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>{location}</span>
    </a>
  );
}
