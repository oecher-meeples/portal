import { nameWithNickname } from "@/lib/members/member-display-name";

/** Vereinsmitglied in einer Auswahl („An Vereinsmitglied ausgeben“, Umbuchen,
 * Guardian-Verwaltung): echter Name, dazu — nur wenn vorhanden und abweichend —
 * der Meeple-Anzeigename und ob das Mitglied ein Portal-Login hat (#878). */
export type MemberOption = {
  id: string;
  displayName: string;
  /** Meeple-Anzeigename, nur wenn er vom echten Namen abweicht. */
  nickname?: string | null;
  /** Mitglied hat ein Login („Mit Portalzugang“). */
  hasAccount?: boolean;
};

/** Suchtext einer Option: „Vorname Nachname (Nickname)“ — die Suche trifft so
 * unabhängig davon, ob Vorname, Nachname oder Nickname getippt wird. */
export function memberSearchLabel(option: MemberOption): string {
  return nameWithNickname(option.displayName, option.nickname);
}
