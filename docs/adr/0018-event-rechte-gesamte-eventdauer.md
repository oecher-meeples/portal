---
status: accepted
supersedes-in-part: 0006
---

# `event:*`-Rechte über die Helferrolle gelten für die ganze Eventdauer

[ADR-0006](0006-schicht-buchung-statt-permission-fuer-event-rechte.md) und [ADR-0012](0012-helferrolle-generalisiert-schicht-buchung-rechte.md) binden ein Recht an den gebuchten Zeitblock (`ShiftBooking.startsAt`–`endsAt`). Für die Flohmarkt-Kasse ist das richtig (Geld, Vier-Augen-Prinzip). Für den Event-Betrieb (`event:games`, `event:stats`, `event:explainer`) ist es zu eng: wer um 18–20 Uhr die Leihe besetzt, muss um 22 Uhr noch zurücknehmen, Zahlen prüfen und aufräumen können.

## Entscheidung

Für Rechte mit dem Präfix `event:` gilt die Gewährung über die Helferrolle für die **gesamte Eventdauer** (`Event.startsAt` ≤ jetzt ≤ `Event.endsAt`, ohne Ende ab Beginn), sobald das Meeple für **dieses Event** eine `ShiftBooking` in einer Rolle mit passendem `grantsPermissionKey` hat. Dauerhafte Permission **oder** Helfer-Gewährung (ODER). Alle anderen Schlüssel (Kasse/Flohmarkt) bleiben blockgebunden (`hasRoleGrantedPermission`).

- Prüfung zentral in `src/lib/events/event-rights.ts` (`hasEventRoleGrantedPermission`); Server Actions über `ActionGuardOptions.eventRole`, Seiten über `hasEventPermission`.
- Vor Beginn und nach Ende des Events gibt es keinen Zugriff über die Helferrolle (der Nachlauf des Betriebsfensters zählt nicht).
- Die Navigation zeigt „Event-Betrieb“, solange eine solche Gewährung für ein laufendes Event besteht.
- Das Helferrollen-Formular weist bei `event:*`-Schlüsseln auf „gilt für die ganze Eventdauer“ hin.

## Considered Options

- **Zeitblock beibehalten:** verworfen — Helfer verlieren mitten in der Rückgabe das Recht.
- **Dauerhafte Permission vergeben:** verworfen — Aufräumen nach jedem Event, genau das wollte ADR-0006 vermeiden.
- **Gewährung über Betriebsfenster (30/14 Tage):** verworfen — Verleih bleibt ohnehin an das laufende Event gebunden, ein längerer Zugriff bringt nichts.

## Nachtrag #840: `event:operate`

Neben dem dauerhaften `event:games` und der Helferrolle gibt es die Permission `event:operate` (gedacht für die Rolle Meeple). Sie wirkt **nur** als Ersatz für `event:games` bei Verleih-Aktionen (Herausgeben, Zurücknehmen, private Spiele) und **nur**, solange ein veröffentlichtes Event mit `hasClubGames` läuft (`startsAt`–`endsAt`, alle Eventtage, nicht nur Öffnungszeiten; bei Aktionen mit `eventId` genau dieses). „Spiele bewegen“ und Auswertung bleiben bei `event:games` bzw. `event:stats`. Umsetzung: `hasEventOperateAccess` (`event-rights.ts`), `ActionGuardOptions.eventOperate`, `hasEventLoanAccess` für Seiten; Nav-Eintrag nur während des Events.
