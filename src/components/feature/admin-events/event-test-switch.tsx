"use client";

import { Button } from "@/components/ui/button";
import { useAction } from "@/components/ui/use-action";
import { setEventTestAction } from "@/lib/events/event-test-actions";
import { writeEventTestFlag } from "@/lib/events/event-test-flag";

/**
 * Schalter „Event-Test“ (#742) auf der Event-Detailseite, nur für Admins: das
 * Event gilt in diesem Browser als laufend — zum Testen von Verleih und
 * Gast-Sicht ohne echtes Event. Es läuft immer nur ein Test; läuft er für ein
 * anderes Event (`blockedBy` = dessen Titel), ist der Schalter gesperrt.
 * Cookie und `localStorage` werden hier gespiegelt.
 */
export function EventTestSwitch({
  eventId,
  active,
  blockedBy = null,
}: {
  eventId: string;
  active: boolean;
  blockedBy?: string | null;
}) {
  const { run, pending, error } = useAction();

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        size="sm"
        variant={active ? "default" : "outline"}
        aria-pressed={active}
        disabled={pending || blockedBy !== null}
        onClick={() =>
          run(async () => {
            const result = await setEventTestAction(!active, eventId);
            if ("error" in result) return result;
            writeEventTestFlag(result.eventId);
          })
        }
      >
        Event-Test {active ? "ausschalten" : "einschalten"}
      </Button>
      {blockedBy !== null && (
        <p className="text-muted-foreground text-xs">
          Der Event-Test für „{blockedBy}“ läuft noch — beende ihn zuerst auf
          der Detailseite dieses Events.
        </p>
      )}
      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  );
}
