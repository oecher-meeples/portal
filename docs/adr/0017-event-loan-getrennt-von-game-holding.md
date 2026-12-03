---
status: accepted
---

# Event-Schnellleihe (`EventLoan`) getrennt von `GameHolding`

Epic #718. Während eines Spieltags geben Helfer:innen Spiele an Gäste heraus, ohne dass Personen erfasst werden. Das Portal soll wissen, **was** gerade draußen ist, nicht **wer** es hat.

**Entscheidung:** Eigene Tabelle `event_loans` (Exemplar, Event, raus/rein, buchendes Meeple) statt `GameHolding`.

- **Warum kein `GameHolding`:** Ein Aufenthalt ist die Besitz-/Standorthistorie eines Exemplars (Einheit oder Vereinsmitglied, Bestätigung, Ausleih-Zähler). Eine Gastleihe hat weder Ziel-Einheit noch Person, würde Zähler (#602) verfälschen und die Retention (1 Jahr) mit der Statistik koppeln. Das Exemplar bleibt physisch „im Raum" und behält seinen Aufenthalt; nur die offene `EventLoan` markiert es als nicht verfügbar.
- **Freigabe vs. Zyklus:** `PrivateEventLoan` bleibt die Freigabe eines privaten Spiels für ein Event („OFFERED"). Die einzelnen Schnellleih-Zyklen stehen nur in `event_loans` und ändern den Freigabestatus nicht. Ein privates Exemplar ist verfügbar, wenn es freigegeben ist und keine offene `EventLoan` hat.
- **Genau ein Ziel:** je Zeile entweder `gameCopyId` oder `privateEntryId` (CHECK `num_nonnulls(...) <= 1`, weil `SetNull` beim Löschen eines Privateintrags die Historie nicht brechen darf); `boardGameId` ist immer gesetzt (Titel-Statistik, Vorhersage). Pro Exemplar höchstens eine offene Zeile (partielle Unique-Indizes).
- **3-Minuten-Regel:** < 3 min ist eine Korrekturbuchung (zählt nicht), genau 3 min ein Erfassungsfehler (zählt, aber keine Vorhersage); eine Konfliktauflösung „Alte Ausleihe abschließen" setzt `returnedAt = issuedAt + 3 min`. Die Konstante steht einmalig in `lib/events/event-loan-stats.ts`.

## Private Inventarnummer `pinv-<Nr>`

Private Exemplare bekommen eine eigene Nummer (`PrivateGameCollectionEntry.privateInventoryNumber`, Sequenz). **Fremdschlüssel statt String-Referenz:** Die Nummer wird beim Scannen in die Entry-Id aufgelöst und nie als Text gespeichert — eine Umbenennung des Formats bricht keine Historie.

Damit die Nummer stabil bleibt, gleicht der BGG-Besitz-Import per `upsert` über `(meepleId, boardGameId)` ab und löscht nur, was im Import fehlt. Das frühere „alles löschen, neu anlegen" hätte bei jedem Re-Import neue Ids und Nummern erzeugt.

## Event-Einheit über `eventId`

Die Event-Einheit gehört per `StorageUnit.eventId` (unique, `SetNull`) zum Event, nicht per Code `OM-BOX-nnnn` (#738, Label `<Titel> · <Datum>`): Ein Slug oder Titel kann sich ändern und verwaiste die Einheit bei einer Umbenennung. Der Code entsteht nur beim Anlegen und bleibt nur Etikett.

- **Anlegen** automatisch beim Verlassen des Entwurfs (`syncEventUnit`), nicht mehr durch eine Admin-Seite „Event-Ausgabe".
- **Aufräumen** ist seit #757 eine bewusste Admin-Aktion (`cleanupEventUnit`, Card „Spiele“), erst nach Eventende und nur bei leerem Baum (kein automatischer Hook mehr): Dauer-Einheiten werden abgehängt, Event-Regale (`createdForEventId`) gelöscht (Aufenthalte wandern auf die Eltern-Einheit) oder stillgelegt, die Event-Einheit wird **stillgelegt**, wenn Aufenthalte auf sie oder ihre Regale zeigen (`GameHolding.unit` ist `Restrict`; Löschen würde die Standort-Historie verfälschen), sonst gelöscht. Der Jahreswechsel-Cron löscht stillgelegte Event-Einheiten, sobald die Retention ihre Aufenthalte entfernt hat.
- Spiele, Boxen und Regale bewegt der Scanner-Modus „Übergeben" (`/scan?modus=uebergeben&ziel=<Einheit>`); „Alle Event-Spiele direkt in Unsortiert umlagern" überspringt Exemplare mit offener Leihe, damit ein fehlendes Spiel nicht still als „im Lager" gilt.

**Nicht wieder vorschlagen:** Gastleihen als `GameHolding` abbilden oder eine Person/Gast-Kennung an `EventLoan` hängen. `EventShelfAssignment` wurde mit #734 entfernt.
