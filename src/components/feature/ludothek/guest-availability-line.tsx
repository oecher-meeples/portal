import type { GuestCopyAvailability } from "@/lib/events/guest-area";
import { formatTimePlain } from "@/lib/utils/format";

/** Verfügbarkeitszeile der Gast-Detailseite (#273, #722): bei Event „X von Y
 * verfügbar (Regal …)", mit „(voraussichtlich ab HH:MM)", sobald eine Rückgabe
 * vorhergesagt ist. */
export function GuestAvailabilityLine({
  availability,
}: {
  availability: GuestCopyAvailability;
}) {
  if (availability.kind !== "event") {
    return (
      <p className="text-muted-foreground text-sm">
        {availability.total}{" "}
        {availability.total === 1 ? "Exemplar" : "Exemplare"}
      </p>
    );
  }

  const shelves =
    availability.shelfLabels.length > 0
      ? ` (${availability.shelfLabels.join(", ")})`
      : "";
  const next =
    availability.nextReturnAt && availability.available < availability.inRoom
      ? ` (voraussichtlich ab ${formatTimePlain(availability.nextReturnAt)})`
      : "";
  return (
    <p className="text-muted-foreground text-sm">
      {availability.available} von {availability.inRoom} verfügbar
      {shelves}
      {next}
    </p>
  );
}
