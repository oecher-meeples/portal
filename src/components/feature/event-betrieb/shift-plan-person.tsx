import { MeepleContact } from "@/components/widgets/contact/meeple-contact";
import { Badge } from "@/components/ui/badge";
import type { ShiftPlanHelper } from "@/lib/events/shift-plan-view";

/** Eine eingeteilte Person im Schichtplan (#1032): Bild und Name (Klick öffnet
 * den Kontakt-Dialog), dazu „Du“ bzw. „offen“. */
export function ShiftPlanPerson({
  name,
  helper,
  unconfirmed = false,
}: {
  name: string;
  helper: ShiftPlanHelper;
  unconfirmed?: boolean;
}) {
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
      <MeepleContact
        name={name}
        meepleId={helper.meepleId ?? undefined}
        profilePictureUrl={helper.profilePictureUrl}
        size="sm"
        className="text-left"
        nameClassName="break-words"
      />
      {helper.isOwn && <Badge>Du</Badge>}
      {unconfirmed && <Badge variant="outline">offen</Badge>}
    </span>
  );
}
