"use client";

import { useMemo, useState } from "react";
import { Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Field } from "@/components/ui/field";
import { IdCombobox } from "@/components/ui/id-combobox";
import { useAction } from "@/components/ui/use-action";
import { linkGuestToMeeple } from "@/components/feature/admin-events/guest-link-actions";
import {
  matchGuestToOptions,
  meepleLinkLabel,
  plainGuestName,
  type LinkableMeeple,
} from "@/lib/events/guest-link-match";
import type {
  GuestLinkConflict,
  GuestLinkResolution,
} from "@/lib/events/guest-link";
import { formatDateTimeRange } from "@/lib/utils/format";

/**
 * Gast durch ein Meeple mit Login ersetzen (#821): Chain-Icon hinter dem
 * Gast-Namen in der Helfer-Übersicht. Das Meeple wird sofort gewählt, wenn der
 * Gast-Name genau einen Treffer liefert. Bei Buchungs-Konflikten bietet der
 * Dialog an, entweder die Gast- oder die Meeple-Buchungen zu löschen.
 */
export function GuestLinkDialog({
  eventId,
  guestId,
  guestName,
  meeples,
}: {
  eventId: string;
  guestId: string;
  guestName: string;
  meeples: LinkableMeeple[];
}) {
  const options = useMemo(
    () =>
      meeples.map((meeple) => ({
        id: meeple.id,
        label: meepleLinkLabel(meeple),
      })),
    [meeples],
  );
  const initialMatch = useMemo(() => {
    const matches = matchGuestToOptions(guestName, options);
    return matches.length === 1 ? matches[0].id : null;
  }, [guestName, options]);
  const [meepleId, setMeepleId] = useState<string | null>(initialMatch);
  const [conflicts, setConflicts] = useState<GuestLinkConflict[] | null>(null);
  const [open, setOpen] = useState(false);
  const resolve = useAction({
    onSuccess: () => {
      setOpen(false);
      setConflicts(null);
    },
  });
  const name = plainGuestName(guestName);

  /** Verknüpft; Konflikte (nur ohne `resolution`) landen im State. */
  async function link(
    chosenMeepleId: string,
    resolution?: GuestLinkResolution,
  ) {
    const result = await linkGuestToMeeple(
      eventId,
      guestId,
      chosenMeepleId,
      resolution,
    );
    if ("conflicts" in result) {
      setConflicts(result.conflicts);
      return { error: "Die Buchungen überschneiden sich." };
    }
    return result;
  }

  function reset() {
    setMeepleId(initialMatch);
    setConflicts(null);
  }

  return (
    <ActionDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          variant="outline"
          size="icon-xs"
          aria-label={`${name} mit Meeple verknüpfen`}
          title="Mit Meeple verknüpfen"
        >
          <Link2 className="size-3" />
        </Button>
      }
      title="Helfer mit Meeple verknüpfen"
      description={`„${name}“ ist ein Gast ohne Portalzugang. Wähle das Meeple mit Login: Verfügbarkeiten und Schichtbuchungen gehen auf das Meeple über, der Gast wird danach in allen Events gelöscht. Hat das Meeple am selben Tag schon eine Meldung, bleibt sie bestehen. Das lässt sich nicht rückgängig machen.`}
      contentClassName="sm:max-w-lg"
      submitLabel="Verknüpfen"
      canSubmit={meepleId !== null && conflicts === null}
      onReset={reset}
      action={async () => {
        if (!meepleId) return { error: "Bitte ein Meeple wählen." };
        return link(meepleId);
      }}
    >
      <Field label="Meeple" htmlFor="guest-link-meeple">
        <IdCombobox
          options={options}
          value={meepleId}
          onValueChange={(id) => {
            setMeepleId(id);
            setConflicts(null);
          }}
          initialInput={name}
          placeholder="Meeple suchen …"
        />
      </Field>
      {conflicts && meepleId && (
        <div className="flex flex-col gap-2 text-sm">
          <p className="font-medium">
            {conflicts.length} Buchung(en) überschneiden sich:
          </p>
          <ul className="max-h-40 list-disc overflow-y-auto pl-5">
            {conflicts.map((conflict) => (
              <li key={conflict.guestBookingId}>
                {conflict.roleName},{" "}
                {formatDateTimeRange(conflict.startsAt, conflict.endsAt)}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["delete-guest-bookings", "Helferbuchungen löschen"],
                ["delete-meeple-bookings", "Meeplebuchungen löschen"],
              ] as const
            ).map(([resolution, label]) => (
              <Button
                key={resolution}
                type="button"
                variant="outline"
                size="sm"
                disabled={resolve.pending}
                onClick={() => resolve.run(() => link(meepleId, resolution))}
              >
                {label}
              </Button>
            ))}
          </div>
          {resolve.error && <p className="text-destructive">{resolve.error}</p>}
        </div>
      )}
    </ActionDialog>
  );
}
