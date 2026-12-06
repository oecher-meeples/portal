import { redirect } from "next/navigation";
import { requireMember } from "@/lib/auth/session";
import {
  hasEventLoanAccess,
  hasEventPermission,
} from "@/lib/events/event-permission";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeading } from "@/components/ui/page-heading";
import { EventBetriebView } from "@/components/feature/event-betrieb/event-betrieb-view";
import { EventLoanTab } from "@/components/feature/event-betrieb/event-loan-tab";
import { EventMovementMenu } from "@/components/feature/event-betrieb/event-movement-menu";
import { PrivateLoansPanel } from "@/components/feature/event-betrieb/private-loans-panel";
import { EventInfoTab } from "@/components/feature/event-betrieb/event-info-tab";
import { EventStatsTab } from "@/components/feature/event-betrieb/event-stats-tab";
import { ShiftPlanTab } from "@/components/feature/event-betrieb/shift-plan-tab";
import { loadShiftPlanView } from "@/lib/events/shift-plan-view";
import { loadEventInfo, loadEventStats } from "@/lib/events/event-loan-queries";
import { loadEventMovement } from "@/lib/events/event-movement-target";
import { listOfferedPrivateLoansForEvent } from "@/lib/ludothek/private-event-loans";
import { listEventLoanTitleOptions } from "@/lib/events/event-loans-lookup";
import { isEventRunning } from "@/lib/events/upcoming";
import { listRunningClubGamesEvents } from "@/lib/events/event-rights";
import {
  listRecentEvents,
  resolveSelectedEvent,
} from "@/lib/events/event-selection";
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
  const [canGames, canLoans, canStats] = await Promise.all([
    hasEventPermission(who, "event:games"),
    hasEventLoanAccess(who),
    hasEventPermission(who, "event:stats"),
  ]);
  // #840: nur `event:operate` → Verleih/Private/Info, ohne „Spiele bewegen“.
  const tabs = visibleEventBetriebTabs({ canGames: canLoans, canStats });
  const tab = resolveEventBetriebTab(params.tab, tabs);
  if (!tab) redirect("/403");

  const isAdmin = await hasPermission(user.id, "admin:access");
  const testEventId = isAdmin ? await readEventTestEventId() : null;
  const events = canGames
    ? await listRecentEvents(undefined, { includeDrafts: testEventId !== null })
    : await listRunningClubGamesEvents();
  const event = resolveSelectedEvent(
    params.event ?? testEventId ?? undefined,
    events,
  );
  const runningEventId =
    event && (await isEventRunning(event)) ? event.id : null;

  return (
    <PageContainer>
      <div className="focus-mode:hidden">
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
      </div>
      <EventBetriebView tab={tab} tabs={tabs} eventId={event?.id}>
        {tab === "verleih" ? (
          <EventLoanTab
            eventId={runningEventId}
            titleOptions={
              runningEventId
                ? await listEventLoanTitleOptions(runningEventId)
                : []
            }
            movementMenu={
              canGames && (
                <EventMovementMenu
                  movement={event ? await loadEventMovement(event.id) : null}
                />
              )
            }
          />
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
          <EventInfoTab
            eventId={event.id}
            {...await loadEventInfo(event.id)}
            now={new Date()}
          />
        ) : tab === "schichtplan" ? (
          <ShiftPlanTab
            key={event.id}
            {...await loadShiftPlanView(event.id, meeple.id)}
          />
        ) : (
          <EventStatsTab {...await loadEventStats(event.id)} />
        )}
      </EventBetriebView>
    </PageContainer>
  );
}
