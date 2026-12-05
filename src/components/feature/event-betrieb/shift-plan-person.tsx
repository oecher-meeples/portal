"use client";

import { useState } from "react";
import { MeepleContact } from "@/components/widgets/contact/meeple-contact";
import { Badge } from "@/components/ui/badge";
import { shortHelperName } from "@/lib/events/helper-short-name";
import type { ShiftPlanHelper } from "@/lib/events/shift-plan-view";

/** Eine eingeteilte Person im Schichtplan (#1032): Bild und Name (Klick öffnet
 * den Kontakt-Dialog), dazu „Du“ bzw. „offen“. Herausgezoomt (`scale`) steht
 * ein gekürzter Name; den vollen zeigt der Tap (#1053). */
export function ShiftPlanPerson({
  name,
  helper,
  unconfirmed = false,
  scale = 1,
}: {
  name: string;
  helper: ShiftPlanHelper;
  unconfirmed?: boolean;
  scale?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const short = shortHelperName(name, scale);
  // Meeples zeigen den vollen Namen im Kontakt-Dialog, Gäste klappen ihn auf.
  const expandable = !helper.meepleId && short !== name;
  const contact = (
    <MeepleContact
      name={name}
      displayName={expandable && expanded ? name : short}
      meepleId={helper.meepleId ?? undefined}
      profilePictureUrl={helper.profilePictureUrl}
      size="sm"
      className="text-left"
      nameClassName="break-words"
    />
  );
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
      {expandable ? (
        <span
          role="button"
          tabIndex={0}
          aria-label={name}
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") setExpanded((value) => !value);
          }}
        >
          {contact}
        </span>
      ) : (
        contact
      )}
      {helper.isOwn && <Badge>Du</Badge>}
      {unconfirmed && <Badge variant="outline">offen</Badge>}
    </span>
  );
}
