import { redirect } from "next/navigation";
import { requireMember } from "@/lib/auth/session";
import { hasEventPermission } from "@/lib/events/event-permission";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeading } from "@/components/ui/page-heading";
import { EventBetriebView } from "@/components/feature/event-betrieb/event-betrieb-view";
import { EventLoanTab } from "@/components/feature/event-betrieb/event-loan-tab";
import { EventMovementPanel } from "@/components/feature/event-betrieb/event-movement-panel";
import { PrivateLoansPanel } from "@/components/feature/event-betrieb/private-loans-panel";
import { EventInfoTab } from "@/components/feature/event-betrieb/event-info-tab";
import { EventStatsTab } from "@/components/feature/event-betrieb/event-stats-tab";
import { loadEventInfo, loadEventStats } from "@/lib/events/event-loan-queries";
import { loadEventMovement } from "@/lib/events/event-movement-target";
import { listOfferedPrivateLoansForEvent } from "@/lib/ludothek/private-event-loans";
import { listEventLoanTitleOptions } from "@/lib/events/event-loans-lookup";
import { isEventRunning } from "@/lib/events/upcoming";
import {
  listRecentEvents,
  resolveSelectedEvent,
} from "@/lib/events/event-selection";
import { EventTestSwitch } from "@/components/feature/event-betrieb/event-test-switch";
import { readEventTestEventId } from "@/lib/events/event-test-server";
import { hasPermission } from "@/lib/auth/permissions";
import { EventSelect } from "@/components/feature/event-betrieb/event-select";
import {
  resolveEventBetriebTab,
  visibleEventBetriebTabs,
} from "@/lib/events/event-betrieb-tabs";

type SearchParams = Promise<{ tab?: string; event?: string }>;

export default async function EventBetriebPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const { user, meeple } = await requireMember();
  const who = { userId: user.id, meepleId: meeple.id };
  const [canGames, canStats] = await Promise.all([
    hasEventPermission(who, "event:games"),
    hasEventPermission(who, "event:stats"),
  ]);
  const tabs = visibleEventBetriebTabs({ canGames, canStats });
  const tab = resolveEventBetriebTab(params.tab, tabs);
  if (!tab) redirect("/403");

  const events = await listRecentEvents();
  const testEventId = await readEventTestEventId();
  const event = resolveSelectedEvent(
    params.event ?? testEventId ?? undefined,
    events,
  );
  const isAdmin = await hasPermission(user.id, "admin:access");
  const runningEventId =
    event && (await isEventRunning(event)) ? event.id : null;

  return (
    <PageContainer>
      <PageHeading
        eyebrow="Mitgliederbereich"
        title="Event-Betrieb"
        action={
          <EventSelect
            events={events}
            selectedId={event?.id ?? null}
            tab={tab}
          />
        }
        description={
          event
            ? event.title
            : "Kein Event im Betriebsfenster — wähle eins aus."
        }
      />
      {isAdmin && <EventTestSwitch active={testEventId !== null} />}
      <EventBetriebView tab={tab} tabs={tabs} eventId={event?.id}>
        {tab === "verleih" ? (
          <div className="flex flex-col gap-4">
            <EventMovementPanel
              movement={event ? await loadEventMovement(event.id) : null}
            />
            <EventLoanTab
              eventId={runningEventId}
              titleOptions={
                runningEventId
                  ? await listEventLoanTitleOptions(runningEventId)
                  : []
              }
            />
          </div>
        ) : tab === "privat" ? (
          <PrivateLoansPanel
            loans={event ? await listOfferedPrivateLoansForEvent(event.id) : []}
            running={runningEventId !== null}
          />
        ) : !event ? (
          <p className="text-muted-foreground text-sm">
            Noch kein Event vorhanden.
          </p>
        ) : tab === "info" ? (
          <EventInfoTab {...await loadEventInfo(event.id)} now={new Date()} />
        ) : (
          <EventStatsTab {...await loadEventStats(event.id)} />
        )}
      </EventBetriebView>
    </PageContainer>
  );
}
