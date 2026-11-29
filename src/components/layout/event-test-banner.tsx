import { getEventTestState } from "@/lib/events/event-test-server";
import { EventTestSync } from "@/components/layout/event-test-sync";

/** Banner „Event-Test aktiv“ (#742) auf allen Seiten, solange das Flag gesetzt ist. */
export async function EventTestBanner() {
  const state = await getEventTestState();
  return (
    <EventTestSync
      title={state.kind === "active" ? state.title : null}
      stale={state.kind === "stale"}
    />
  );
}
