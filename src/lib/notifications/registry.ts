import type { NotificationCloseable, NotificationType } from "./types";
import { EXPLAINER_ATTENDANCE_REMINDER } from "@/lib/explainer/attendance-reminder";

/** Wer gerade schaut — für Notifications, deren Auslöser vom Betrachter
 * abhängt (#338: nur Erklärbären ohne heutige Anmeldung). `meepleId` ist
 * `null` für Gäste. */
export type NotificationViewer = {
  permissionKeys: readonly string[];
  meepleId: string | null;
};

/**
 * Eine im Code verdrahtete automatisierte Notification (#339). Der Code
 * bestimmt **wann** sie erscheint (`isTriggered`) und liefert die Standard-
 * Werte; Anzeigename, Beschreibung, Text und Zielgruppe kann ein Admin per
 * `AutomatedNotificationOverride` überschreiben (#778) — Typ und
 * Schließbarkeit bleiben Code.
 */
export type AutomatedNotificationDefinition = {
  /** Eindeutiger, stabiler Key — identifiziert die Notification sowohl im
   * `AutomatedNotificationDisable`-Flag und im Override als auch als
   * `localStorage`-Id (`automated:<name>`). Nie ändern, ohne beides sowie
   * bereits gespeicherte Schließen-Einträge nachzuziehen. */
  name: string;
  /** Standard-Anzeigename in der Admin-Übersicht. */
  label: string;
  /** Standard-Beschreibung (Admin-Info) — erklärt, **wann** die Notification erscheint. */
  description: string;
  type: NotificationType;
  /** `undefined` = für alle sichtbar (auch Gäste). */
  audiencePermissionKey?: string;
  closeable: NotificationCloseable;
  /** Auslösebedingung — z. B. "DB-Füllstand > X%". Nicht editierbar. */
  isTriggered: (viewer: NotificationViewer) => Promise<boolean>;
  /** Standard-Anzeigetext; `{platzhalter}` werden mit `placeholderValues` ersetzt. */
  defaultMessage: string;
  /** Verfügbare Platzhalter → kurze Erklärung (im Editor angezeigt). */
  placeholders: Record<string, string>;
  /** Aktuelle Werte der Platzhalter für diesen Betrachter. */
  placeholderValues: (
    viewer: NotificationViewer,
  ) => Promise<Record<string, string>> | Record<string, string>;
};

/**
 * Weitere automatisierte Notifications (DB-Füllstand, verdächtige Logins)
 * sind eigene Folge-Issues (siehe #339) — ein Folge-Issue fügt hier nur
 * einen weiteren Eintrag hinzu.
 */
export const AUTOMATED_NOTIFICATIONS: AutomatedNotificationDefinition[] = [
  EXPLAINER_ATTENDANCE_REMINDER,
];
