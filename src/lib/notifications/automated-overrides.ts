import type { AutomatedNotificationDefinition } from "@/lib/notifications/registry";

/**
 * Überschreibungen automatisierter Notifications (#778) — reine Logik:
 * Code-Default plus gespeicherte Abweichung. Die Auslösebedingung bleibt im
 * Code und ist hier nie editierbar.
 */
export type AutomatedNotificationOverrideData = {
  displayName: string | null;
  description: string | null;
  message: string | null;
  audienceOverridden: boolean;
  audienceRoleIds: readonly string[];
};

/** Effektive Texte: gespeicherter Wert, sonst Code-Default. */
export function applyOverride(
  definition: Pick<
    AutomatedNotificationDefinition,
    "label" | "description" | "defaultMessage"
  >,
  override: Pick<
    AutomatedNotificationOverrideData,
    "displayName" | "description" | "message"
  > | null,
) {
  return {
    label: override?.displayName ?? definition.label,
    description: override?.description ?? definition.description,
    messageTemplate: override?.message ?? definition.defaultMessage,
  };
}

const PLACEHOLDER = /\{([^{}]*)\}/g;

/** Platzhalter im Text, die die Notification nicht kennt (z. B. Tippfehler `{anzhal}`). */
export function findUnknownPlaceholders(
  template: string,
  allowed: readonly string[],
): string[] {
  const unknown = new Set<string>();
  for (const [, key] of template.matchAll(PLACEHOLDER)) {
    if (!allowed.includes(key)) unknown.add(key);
  }
  return [...unknown];
}

/** `{platzhalter}` durch Werte ersetzen; unbekannte bleiben unverändert stehen. */
export function renderMessageTemplate(
  template: string,
  values: Record<string, string>,
): string {
  return template.replace(PLACEHOLDER, (match, key: string) =>
    Object.hasOwn(values, key) ? values[key] : match,
  );
}
