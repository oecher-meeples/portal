---
status: accepted
---

# Weitergabe mit Wahl statt reiner Besitzanzeige, Ausleihe zählt erst bestätigt

Geht ein Spiel an eine Person, kann sie es selbst ausleihen oder nur weiterreichen bzw. zurückbringen. Mit der geplanten Aktion „Ausleihen, obwohl das Spiel schon bei mir liegt“ (#852) stellte sich die Frage, ob eine Weitergabe überhaupt noch eine Ausleihe sein muss.

## Entscheidung

1. **Die Wahl bleibt beim Buchen** (#852): „Zum Ausleihen“ oder „Zur Weitergabe“, ohne Vorauswahl. Beim Erhalten kann die empfangende Person die Wahl eines unbestätigten Eintrags überschreiben.
2. **Eine Ausleihe zählt erst, wenn sie bestätigt ist.** Sofort bestätigte Buchungen (Meeple-QR, Spielewart, an extern) zählen sofort.
3. **Die Prüfmarkierung** (`needsCompletenessCheck`) wird bei jeder Ausleihe **sofort** gesetzt, auch unbestätigt, weil das Spiel schon unterwegs ist.
4. Endet eine Ausleihe, ohne je bestätigt worden zu sein (z. B. jemand anderes lagert ein), wird sie beim Beenden gezählt, außer sie wurde abgelehnt (#856).

„Ausleihen, obwohl das Spiel schon bei mir liegt“ gibt es trotzdem: für einen **bestätigten** „Zur Weitergabe“-Aufenthalt, als zusätzliche `GameHolding`-Buchung. So kann der Spielewart Spiele verwalten, ohne die Statistik zu verfälschen.

## Warum die Zählung an der Bestätigung hängt

Würde schon beim Buchen gezählt, müsste das Überschreiben eines unbestätigten Eintrags die Zähler (`recordLoan`: `loanCount` bei Spiel und Mitglied, `loansByWeekday`, `lastLoanedAt`) zurücknehmen. Den vorherigen Wert von `lastLoanedAt` speichert das Datenmodell nicht, er müsste aus der Historie ermittelt werden. Mit der Zählung bei Bestätigung entfällt das, ebenso für abgelehnte Buchungen.

## Considered Options

### Jede Weitergabe ist reine Besitzanzeige, Ausleihen ist ein eigener Schritt: verworfen

Dafür sprach:
- Die Übergabe braucht keine Abfrage.
- Die Technik wird deutlich einfacher: keine Wahl, kein Überschreiben, keine Rücknahme der Statistik, weniger Sonderfälle in der Scanner-Serie „Erhalten“, nur eine Art in Dashboard, Liste und Filter.

Dagegen sprach:
- **Vergessene Ausleihen fallen nicht auf.** Wer das Spiel erhalten hat, kann spielen und hat keinen Anlass für den zweiten Schritt. Eine falsche Wahl sieht der Empfänger beim Bestätigen, eine nie ausgelöste Ausleihe sieht aus wie eine normale Weitergabe. Die Ausleihstatistik wäre vermutlich unbemerkt zu niedrig.
- **Verantwortung wird unklar:** Transport und monatelanges Spielen sähen gleich aus.
- **Prüfmarkierung:** Sie würde nach einer Weitergabe nicht gesetzt, oder bei jedem Personenwechsel, also auch bei reinen Botengängen.
- **Externe und Mitglieder ohne Portalzugang** können nie selbst ausleihen. Es bräuchte eine Ausnahme (an extern immer Ausleihe, nie Ausleihe oder doch wieder eine Abfrage).
- Ist die Weitergabe zum Spielen der Regelfall, wird aus einer Auswahl eine zusätzliche Aktion einer zweiten Person. Diese Häufigkeit ist **angenommen, nicht gemessen**. Wären fast alle Weitergaben reine Botengänge, wäre die Bewertung neu zu prüfen.

### Die empfangende Person wählt beim Bestätigen: verworfen

Die abgebende Person wählt nur das Ziel, der Empfänger „Bestätigen“ oder „Bestätigen und ausleihen“. Er weiß am besten, was er vorhat. Bei sofort bestätigten Buchungen (Meeple-QR, Spielewart), ohne Portalzugang oder ohne Reaktion wird er aber nie gefragt. Das bräuchte Sonderregeln.

### Zählen beim Buchen (bisheriger Stand in #852): verworfen

Braucht die Rücknahme der Zähler beim Überschreiben und Ablehnen, siehe oben.

## Consequences

- `closeAndOpen()` ruft `recordLoan` heute beim Anlegen auf. Die Zählung muss an alle Wege der Bestätigung (Bestätigen, Überschreiben, indirekte Bestätigung #848, Bestätigung durch den Spielewart) sowie an das Beenden unbestätigter Aufenthalte, an **einer** Stelle.
- Jede Ausleihe darf nur einmal gezählt werden.
- Zwischen Buchung und Bestätigung hinkt die Statistik nach.
- Bereits beim Buchen gezählte, noch unbestätigte Aufenthalte dürfen bei der Umstellung nicht erneut gezählt werden.
- Betrifft #852, #854 (Zuweisung verschiebt eine gezählte Ausleihe) und #856.
