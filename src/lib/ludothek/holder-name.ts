import {
  memberDisplayName,
  memberFullName,
  nameWithNickname,
} from "@/lib/members/member-display-name";
import { ANONYMER_MEEPLE_NAME } from "@/lib/ludothek/anonymer-meeple-name";

/**
 * Die Namensregel für Halter eines Spiels (#854) — die eine Stelle. Spiele
 * werden an Vereinsmitglieder verliehen; den echten Namen sieht nur
 * `games:manage`. Alle anderen sehen den Display-Namen des verknüpften
 * Meeple, ohne Meeple-Datensatz „Anonymer Meeple". Nur serverseitig
 * anwenden, damit der echte Name gar nicht erst zum Client gelangt.
 */
export function holderName(
  member: Parameters<typeof memberDisplayName>[0],
  seesRealNames: boolean,
): string {
  if (seesRealNames) return memberDisplayName(member);
  return member.meeple?.displayName ?? ANONYMER_MEEPLE_NAME;
}

/**
 * Ansicht des Spielewarts (`games:manage`): „Vorname Nachname (Nickname)“ —
 * er sieht den echten Namen und erkennt zugleich den Meeple (#899). Fällt
 * ohne Namensfelder wie `memberDisplayName` zurück.
 */
export function holderNameWithNickname(
  member: Parameters<typeof memberDisplayName>[0],
): string {
  return (
    nameWithNickname(memberFullName(member), member.meeple?.displayName) ||
    memberDisplayName(member)
  );
}

/** So beginnt die Notiz einer Weitergabe an extern (`handOverToExternal`). */
export const EXTERNAL_NOTE_PREFIX = "An extern weitergegeben: ";

/** Der Name aus der Notiz — andere Notizen bleiben unverändert. */
export function externalNameFromNote(note: string | null): string {
  if (!note) return "";
  return note.startsWith(EXTERNAL_NOTE_PREFIX)
    ? note.slice(EXTERNAL_NOTE_PREFIX.length).trim()
    : note.trim();
}
