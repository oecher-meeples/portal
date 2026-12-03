"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { SettingsCardButton } from "@/components/feature/admin-settings/settings-card-button";
import { updateNewsUpcomingCount } from "@/components/feature/admin-settings/actions";
import {
  MAX_UPCOMING_PREVIEW_COUNT,
  MIN_UPCOMING_PREVIEW_COUNT,
} from "@/lib/content/news-time-filter";

const OPTIONS = Array.from(
  { length: MAX_UPCOMING_PREVIEW_COUNT - MIN_UPCOMING_PREVIEW_COUNT + 1 },
  (_, index) => MIN_UPCOMING_PREVIEW_COUNT + index,
);

/** „Termine in der Übersicht“-Karte auf /admin/einstellungen (#979): wie viele
 * kommende Termine „Nächste Termine“ in der Ansicht „Alle“ auf /news zeigt. */
export function NewsUpcomingDialog({ count }: { count: number }) {
  const [value, setValue] = useState(count);

  return (
    <ActionDialog
      trigger={
        <SettingsCardButton
          title="Termine in der Übersicht"
          description="Anzahl der Termine im Abschnitt „Nächste Termine“ auf /news unter „Alle“."
          status={{ label: `${count} ${count === 1 ? "Termin" : "Termine"}` }}
        />
      }
      title="Termine in der Übersicht"
      description="So viele kommende Termine zeigt der Abschnitt „Nächste Termine“ in der Ansicht „Alle“ auf /news. Alle weiteren Termine stehen unter „Termine“."
      submitLabel="Speichern"
      action={() => updateNewsUpcomingCount(value)}
      onReset={() => setValue(count)}
    >
      <Field label="Anzahl der Termine" htmlFor="news-upcoming-count">
        <NativeSelect
          id="news-upcoming-count"
          size="md"
          className="w-full"
          value={value}
          onChange={(event) => setValue(Number(event.target.value))}
        >
          {OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </NativeSelect>
      </Field>
    </ActionDialog>
  );
}
