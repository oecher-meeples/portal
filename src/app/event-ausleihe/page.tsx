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
import {
  findCurrentOrLastEvent,
  isEventRunningAt,
} from "@/lib/events/upcoming";
import {
  resolveEventBetriebTab,
  visibleEventBetriebTabs,
} from "@/lib/events/event-betrieb-tabs";

type SearchParams = Promise<{ tab?: string }>;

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

  const event = await findCurrentOrLastEvent();
  const runningEventId = event && isEventRunningAt(event) ? event.id : null;

  return (
    <PageContainer>
      <PageHeading
        eyebrow="Mitgliederbereich"
        title="Event-Betrieb"
        description={
          event ? event.title : "Kein laufendes oder zuletzt beendetes Event."
        }
      />
      <EventBetriebView tab={tab} tabs={tabs}>
        {tab === "verleih" ? (
          <div className="flex flex-col gap-4">
            <EventMovementPanel movement={await loadEventMovement()} />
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
