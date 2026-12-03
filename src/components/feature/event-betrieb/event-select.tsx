"use client";

import { useRouter } from "next/navigation";
import { NativeSelect } from "@/components/ui/native-select";
import {
  eventBetriebHref,
  type EventBetriebTab,
} from "@/lib/events/event-betrieb-tabs";
import { formatDateMedium } from "@/lib/utils/format";

/** Event-Dropdown des Event-Betriebs (#741): die letzten Events, Auswahl steckt in `?event=`. */
export function EventSelect({
  events,
  selectedId,
  tab,
}: {
  events: { id: string; title: string; startsAt: Date }[];
  selectedId: string | null;
  tab: EventBetriebTab;
}) {
  const router = useRouter();
  if (events.length === 0) return null;

  return (
    <NativeSelect
      aria-label="Event wählen"
      value={selectedId ?? ""}
      onChange={(event) =>
        router.push(eventBetriebHref(tab, event.target.value))
      }
    >
      {selectedId === null && <option value="">Event wählen …</option>}
      {events.map((event) => (
        <option key={event.id} value={event.id}>
          {event.title} · {formatDateMedium(event.startsAt)}
        </option>
      ))}
    </NativeSelect>
  );
}
