"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { Field, TextField, TextAreaField } from "@/components/ui/field";
import { MultiSelectCombobox } from "@/components/ui/multi-select-combobox";
import { NativeSelect } from "@/components/ui/native-select";
import { createManualNotification } from "@/lib/notifications/actions";
import {
  NOTIFICATION_CLOSEABLE_LABELS,
  NOTIFICATION_TYPE_LABELS,
} from "@/lib/notifications/labels";
import type {
  NotificationCloseable,
  NotificationType,
} from "@/lib/notifications/types";

export function CreateNotificationDialog({
  roles,
}: {
  roles: { id: string; name: string }[];
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState<NotificationType>("info");
  const [audienceRoleNames, setAudienceRoleNames] = useState<string[]>([]);
  const [closeable, setCloseable] = useState<NotificationCloseable>("yes");
  const [message, setMessage] = useState("");

  function reset() {
    setName("");
    setType("info");
    setAudienceRoleNames([]);
    setCloseable("yes");
    setMessage("");
  }

  return (
    <ActionDialog
      trigger={<Button size="sm">+ Neue Benachrichtigung</Button>}
      title="Neue Benachrichtigung"
      submitLabel="Anlegen"
      canSubmit={Boolean(name.trim() && message.trim())}
      action={() =>
        createManualNotification({
          name: name.trim(),
          type,
          audienceRoleIds: roles
            .filter((role) => audienceRoleNames.includes(role.name))
            .map((role) => role.id),
          closeable,
          message: message.trim(),
        })
      }
      onReset={reset}
    >
      <div className="flex flex-col gap-4">
        <TextField
          id="notification-name"
          label="Name (intern, für die Übersicht)"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="z. B. Wartungsankündigung Oktober"
          required
        />
        <TextAreaField
          id="notification-message"
          label="Anzeigetext"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          required
        />
        <Field label="Dringlichkeit" htmlFor="notification-type">
          <NativeSelect
            id="notification-type"
            size="md"
            className="w-full"
            value={type}
            onChange={(event) =>
              setType(event.target.value as NotificationType)
            }
          >
            {Object.entries(NOTIFICATION_TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Zielgruppe" htmlFor="notification-audience">
          <MultiSelectCombobox
            id="notification-audience"
            options={roles.map((role) => role.name)}
            value={audienceRoleNames}
            onValueChange={setAudienceRoleNames}
            placeholder="Alle (auch Gäste) — oder Rollen wählen"
          />
        </Field>
        <Field
          label="Schließbarkeit im Banner"
          htmlFor="notification-closeable"
        >
          <NativeSelect
            id="notification-closeable"
            size="md"
            className="w-full"
            value={closeable}
            onChange={(event) =>
              setCloseable(event.target.value as NotificationCloseable)
            }
          >
            {Object.entries(NOTIFICATION_CLOSEABLE_LABELS).map(
              ([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ),
            )}
          </NativeSelect>
        </Field>
      </div>
    </ActionDialog>
  );
}
