"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { Field, TextField, TextAreaField } from "@/components/ui/field";
import { MultiSelectCombobox } from "@/components/ui/multi-select-combobox";
import { NativeSelect } from "@/components/ui/native-select";
import { updateAutomatedNotification } from "@/lib/notifications/actions";

export type EditableAutomatedNotification = {
  name: string;
  label: string;
  description: string;
  /** Aktueller Text (Override oder Code-Default) mit `{platzhalter}`. */
  message: string;
  /** Verfügbare Platzhalter → Erklärung. */
  placeholders: Record<string, string>;
  /** `true`, wenn die Zielgruppe überschrieben ist. */
  audienceOverridden: boolean;
  audienceRoleIds: string[];
};

/** Bearbeiten von Name, Beschreibung, Text und Zielgruppe einer automatisierten
 * Notification (#778). Die Auslösebedingung ist Code und hier nicht editierbar. */
export function EditAutomatedNotificationDialog({
  notification,
  roles,
}: {
  notification: EditableAutomatedNotification;
  roles: { id: string; name: string }[];
}) {
  const initialRoleNames = roles
    .filter((role) => notification.audienceRoleIds.includes(role.id))
    .map((role) => role.name);
  const [label, setLabel] = useState(notification.label);
  const [description, setDescription] = useState(notification.description);
  const [message, setMessage] = useState(notification.message);
  const [customAudience, setCustomAudience] = useState(
    notification.audienceOverridden,
  );
  const [roleNames, setRoleNames] = useState(initialRoleNames);
  const placeholderKeys = Object.keys(notification.placeholders);

  function reset() {
    setLabel(notification.label);
    setDescription(notification.description);
    setMessage(notification.message);
    setCustomAudience(notification.audienceOverridden);
    setRoleNames(initialRoleNames);
  }

  return (
    <ActionDialog
      trigger={
        <Button variant="outline" size="sm">
          Bearbeiten
        </Button>
      }
      title="Automatisierte Benachrichtigung bearbeiten"
      description="Die Auslösebedingung ist fest im Code hinterlegt und nicht änderbar — die Beschreibung sollte sie verständlich erklären."
      submitLabel="Speichern"
      canSubmit={Boolean(label.trim() && description.trim() && message.trim())}
      action={() =>
        updateAutomatedNotification(notification.name, {
          displayName: label,
          description,
          message,
          audienceRoleIds: customAudience
            ? roles
                .filter((role) => roleNames.includes(role.name))
                .map((role) => role.id)
            : null,
        })
      }
      onReset={reset}
    >
      <div className="flex flex-col gap-4">
        <TextField
          id={`auto-label-${notification.name}`}
          label="Name"
          value={label}
          onChange={(event) => setLabel(event.target.value)}
          required
        />
        <TextAreaField
          id={`auto-description-${notification.name}`}
          label="Beschreibung (nur Admin-Info, inkl. Auslösebedingung)"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          required
        />
        <div className="flex flex-col gap-1.5">
          <TextAreaField
            id={`auto-message-${notification.name}`}
            label="Anzeigetext"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            required
          />
          {placeholderKeys.length > 0 && (
            <p className="text-muted-foreground text-xs">
              Platzhalter:{" "}
              {placeholderKeys.map((key, index) => (
                <span key={key}>
                  {index > 0 && ", "}
                  <code>{`{${key}}`}</code> – {notification.placeholders[key]}
                </span>
              ))}
            </p>
          )}
        </div>
        <Field
          label="Zielgruppe"
          htmlFor={`auto-audience-${notification.name}`}
        >
          <NativeSelect
            id={`auto-audience-${notification.name}`}
            size="md"
            className="w-full"
            value={customAudience ? "custom" : "default"}
            onChange={(event) =>
              setCustomAudience(event.target.value === "custom")
            }
          >
            <option value="default">Standard (aus dem Code)</option>
            <option value="custom">Eigene Zielgruppe (Rollen)</option>
          </NativeSelect>
        </Field>
        {customAudience && (
          <MultiSelectCombobox
            id={`auto-roles-${notification.name}`}
            options={roles.map((role) => role.name)}
            value={roleNames}
            onValueChange={setRoleNames}
            placeholder="Alle (auch Gäste) — oder Rollen wählen"
          />
        )}
      </div>
    </ActionDialog>
  );
}
