"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  EVENT_BETRIEB_TAB_LABELS,
  eventBetriebHref,
  resolveEventBetriebTab,
  type EventBetriebTab,
} from "@/lib/events/event-betrieb-tabs";

/** Rahmen der Event-Betrieb-Seite (#720): nur berechtigte Tabs werden gerendert,
 * `children` ist der Inhalt des aktiven Tabs (die Seite lädt nur dessen Daten). */
export function EventBetriebView({
  tab,
  tabs,
  eventId = null,
  children,
}: {
  tab: EventBetriebTab;
  tabs: readonly EventBetriebTab[];
  /** Gewähltes Event — bleibt beim Tab-Wechsel erhalten (#741). */
  eventId?: string | null;
  children: ReactNode;
}) {
  const router = useRouter();

  return (
    <Tabs
      value={tab}
      onValueChange={(value) =>
        router.push(
          eventBetriebHref(
            resolveEventBetriebTab(String(value), tabs) ?? tab,
            eventId,
          ),
        )
      }
    >
      <TabsList className="focus-mode:hidden">
        {tabs.map((t) => (
          <TabsTrigger key={t} value={t}>
            {EVENT_BETRIEB_TAB_LABELS[t]}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value={tab} className="pt-2">
        {children}
      </TabsContent>
    </Tabs>
  );
}
