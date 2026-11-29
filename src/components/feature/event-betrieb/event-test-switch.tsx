"use client";

import { Button } from "@/components/ui/button";
import { useAction } from "@/components/ui/use-action";
import { setEventTestAction } from "@/lib/events/event-test-actions";
import { writeEventTestFlag } from "@/lib/events/event-test-flag";

/**
 * Schalter „Event-Test“ (#742), nur für Admins: das neueste Event gilt in
 * diesem Browser als laufend — zum Testen von Verleih und Gast-Sicht ohne
 * echtes Event. Cookie und `localStorage` werden hier gespiegelt.
 */
export function EventTestSwitch({ active }: { active: boolean }) {
  const { run, pending, error } = useAction();

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        type="button"
        size="sm"
        variant={active ? "default" : "outline"}
        aria-pressed={active}
        disabled={pending}
        onClick={() =>
          run(async () => {
            const result = await setEventTestAction(!active);
            if ("error" in result) return result;
            writeEventTestFlag(result.eventId);
          })
        }
      >
        Event-Test {active ? "ausschalten" : "einschalten"}
      </Button>
      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  );
}
