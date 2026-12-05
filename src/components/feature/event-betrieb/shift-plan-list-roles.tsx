import { ShiftPlanPerson } from "@/components/feature/event-betrieb/shift-plan-person";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import type { ExportList } from "@/lib/events/shift-plan-export";
import type { ShiftPlanHelper } from "@/lib/events/shift-plan-view";
import { cn } from "@/lib/utils/cn";

/** Rollen ohne Schichtplanung (Erklärer, Aufbau, …) als Kacheln, die sich der
 * Bildschirmbreite anpassen (#1032). */
export function ShiftPlanListRoles({
  lists,
  helpers,
}: {
  lists: ExportList[];
  helpers: Record<string, ShiftPlanHelper>;
}) {
  if (lists.length === 0) return null;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {lists.map((list) => (
        <Card key={list.roleName} size="sm">
          <CardHeader>
            <CardTitle>{list.roleName}</CardTitle>
            <Badge>{list.count}</Badge>
          </CardHeader>
          <ul className="flex flex-col gap-1.5 text-sm">
            {list.helpers.map((entry, index) => (
              <li
                key={`${entry.helperId}-${index}`}
                className={cn(
                  "rounded-md border border-transparent p-1",
                  helpers[entry.helperId].isOwn &&
                    "ring-primary bg-yellow-200 ring-2 ring-inset dark:bg-yellow-900",
                  entry.unconfirmed && "border-foreground/40 border-dashed",
                )}
              >
                <ShiftPlanPerson
                  name={entry.name}
                  helper={helpers[entry.helperId]}
                  unconfirmed={entry.unconfirmed}
                />
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
