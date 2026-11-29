import { redirect } from "next/navigation";
import { requireMember, hasPermissionInCurrentView } from "@/lib/auth/session";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeading } from "@/components/ui/page-heading";
import { EventBetriebView } from "@/components/feature/event-betrieb/event-betrieb-view";
import { findCurrentOrLastEvent } from "@/lib/events/upcoming";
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
  const { user } = await requireMember();
  const [canGames, canStats] = await Promise.all([
    hasPermissionInCurrentView(user.id, "event:games"),
    hasPermissionInCurrentView(user.id, "event:stats"),
  ]);
  const tabs = visibleEventBetriebTabs({ canGames, canStats });
  const tab = resolveEventBetriebTab(params.tab, tabs);
  if (!tab) redirect("/403");

  const event = await findCurrentOrLastEvent();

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
        <p className="text-muted-foreground text-sm">Tab „{tab}“ folgt.</p>
      </EventBetriebView>
    </PageContainer>
  );
}
