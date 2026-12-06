/**
 * Der Permission-Katalog — einzige Quelle für Permission-Keys (#522).
 * `prisma/seed-roles.ts` legt daraus die `Permission`-Zeilen an, und
 * `hasPermission`/`requirePermission`/die Action-Guards akzeptieren nur
 * `PermissionKey`, damit ein vertippter Key nicht still `false` liefert.
 *
 * Bewusst ohne Server-Abhängigkeiten: der Seed läuft außerhalb von Next.js.
 */
export const PERMISSIONS = [
  {
    key: "admin:access",
    description:
      'Zugriff auf den Admin-Bereich und dessen Tier-Vorschau (ersetzt die frühere Prüfung auf den Rollennamen "admin", siehe src/lib/auth/session.ts)',
  },
  {
    key: "posts:public",
    description:
      "Öffentliche Beiträge anzeigen, bearbeiten und senden (inkl. Instagram-Crosspost, sofern verbunden) — Nachfolger von posts:write (#321)",
  },
  {
    key: "posts:internal",
    description:
      "Interne (vereinsinterne) Beiträge anzeigen, bearbeiten und senden (#321)",
  },
  { key: "posts:delete", description: "Beiträge löschen" },
  {
    key: "invites:manage",
    description: "Einladungen erzeugen, einsehen und widerrufen",
  },
  { key: "members:manage", description: "Mitgliederverwaltung" },
  {
    key: "members:manage-system-accounts",
    description:
      "Meeple-Profile als System-Konto markieren/entmarkieren (#297) — schließt sie aus Mitgliederzählungen aus",
  },
  {
    key: "roles:manage",
    description:
      "Rollen und deren Rechte bearbeiten (#365) — bewusst getrennt von members:manage, damit nicht jeder Mitglieder-Admin auch die Rollenverwaltung selbst ändern kann",
  },
  {
    key: "instagram:connect",
    description: "Instagram-Verbindung verwalten (OAuth verbinden/trennen)",
  },
  {
    key: "games:manage",
    description:
      "Ludothek verwalten: Spiele und Aufbewahrungseinheiten anlegen, bearbeiten und stilllegen, EAN pflegen, Etiketten drucken, fremde Aufenthalte korrigieren, Mängel schließen, deinventarisieren",
  },
  {
    key: "bank:read",
    description: "Bankdaten entschlüsselt einsehen und exportieren",
  },
  {
    key: "bank:write",
    description: "Vereins-Bankverbindung für die Spendenseite pflegen",
  },
  {
    key: "events:manage",
    description:
      "Events, Schichten und die Event-Einheit verwalten, Flohmarkt-Artikel freigeben/Kasse bedienen außerhalb einer Kasse-Schicht",
  },
  {
    key: "event:games",
    description:
      "Event-Betrieb: Spiele an Gäste herausgeben und zurücknehmen (#719)",
  },
  {
    key: "event:operate",
    description:
      "Event-Betrieb: Spiele herausgeben und zurücknehmen, solange ein Event mit Vereinsspielen läuft (#840) — für die Rolle Meeple gedacht",
  },
  {
    key: "event:stats",
    description: "Event-Betrieb: Info und Auswertung einsehen (#719)",
  },
  {
    key: "event:explainer",
    description:
      "Event-Betrieb: sich als Erklärbär zum laufenden Event an- und abmelden (#740)",
  },
  {
    key: "downloads:manage",
    description:
      "Downloads verwalten (hochladen, Sichtbarkeit ändern, löschen)",
  },
  {
    key: "legal:manage",
    description:
      "Rechtliches-Dokumente verwalten (PDF hochladen, Sections bearbeiten)",
  },
  {
    key: "links:manage",
    description: "Wichtige Links verwalten (anlegen, bearbeiten, löschen)",
  },
  {
    key: "ludothek:view",
    description:
      "Ludothek-Bestand als eingeloggtes Mitglied sehen (Zustand, Standort, Ausleihhistorie) statt nur der öffentlichen Gast-Ansicht",
  },
  {
    key: "ludothek:borrow",
    description:
      "Spiele selbst ausleihen, zurückgeben und weitergeben (Scan-Flow)",
  },
  {
    key: "news:internal:view",
    description: "Interne (vereinsinterne) News-Beiträge lesen",
  },
  {
    key: "lfg:participate",
    description: "Spielergesuche anlegen, beitreten und verwalten",
  },
  {
    key: "market:participate",
    description: "Marktplatz-Angebote anlegen und darauf reagieren",
  },
  {
    key: "notifications:manage",
    description:
      "Globale Benachrichtigungen verwalten: manuelle anlegen/deaktivieren/löschen, automatisierte deaktivieren (#339)",
  },
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number]["key"];

/** Zugriff auf Bankdaten (#1066): die einzige Ausnahme vom Vollzugriff des
 * Systemadmins. Jede Vergabe wird protokolliert (`bank-permission-log.ts`). */
export const BANK_PERMISSION_KEYS: readonly PermissionKey[] = [
  "bank:read",
  "bank:write",
];

export function isBankPermissionKey(key: string) {
  return (BANK_PERMISSION_KEYS as readonly string[]).includes(key);
}

/** Name der seed-erzeugten Systemadmin-Rolle. */
export const SYSADMIN_ROLE_NAME = "sysadmin";

/** Alle Rechte des Systemadmins: der ganze Katalog außer den Bankrechten —
 * neue Keys gehören damit automatisch dazu. */
export const SYSADMIN_PERMISSION_KEYS: readonly PermissionKey[] =
  PERMISSIONS.map((permission) => permission.key).filter(
    (key) => !isBankPermissionKey(key),
  );
