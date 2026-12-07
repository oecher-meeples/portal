# Feature- & Screen-Beschreibung (für Figma-Mockups)

> Abgeleitet aus [Concept.md](Concept.md), [flow.md](flow.md), [schema.md](schema.md), [roadmap.md](roadmap.md) und [design.md](design.md). Dient als Briefing für die Erstellung von Figma-Mockups — gegliedert nach Bereich → Screen → Elemente/Zustände, inkl. Rollen-Sichtbarkeit und Theme-Vorgaben.

---

## Theme-Vorgaben für alle Screens

- Primärfarbe **`#FFDE00`** (Oecher Gelb), Sekundärfarbe **`#000000`**, siehe [design.md](design.md).
- Jeder Screen wird in **Light- und Dark-Mode** gemockt (Default richtet sich nach Systemeinstellung).
- Komponentenbasis: **shadcn/ui**-Stil (klare Kanten, dezente Schatten, Neutral-Grau als Basis, Gelb als Akzent/CTA-Farbe, nie als Vollflächen-Hintergrund).

---

## Rollen (Sichtbarkeits-Matrix)

| Rolle | Zugriff |
|---|---|
| **Gast/Besucher** | Öffentlicher Bereich, nur lesend |
| **Mitglied (Meeple)** | + Mitgliederbereich, Ludothek, LFG, Ersatzteillager, Kleinanzeigen, Helferplan |
| **Moderator** | + Blog-/Termin-Erstellung, Instagram-Freigabe |
| **Admin/Spiele-Moderator** | + Bestandsverwaltung, Schichtplanung, QR-Generierung, Deinventarisierung, Flohmarkt-Steuerung, Mitglieder-Onboarding |

---

## 1. Öffentlicher Bereich (Public Area)

### 1.1 Startseite
- Hero-Bereich mit Vereinsclaim, Primär-CTA "Jetzt Mitglied werden" / "Spenden"
- Vorschau nächster 3 Events (Datum, Titel, Ort)
- Vorschau letzter 3 Blogbeiträge (Bild, Titel, Anrisstext)
- Footer mit Links zu Rechtlichem

### 1.2 Newsroom / Blog-Übersicht
- Filterbare Liste/Grid aller veröffentlichten Beiträge (Datum, Titel, Teaserbild, Anrisstext)
- Kennzeichnung, falls Beitrag auch auf Instagram gespiegelt wurde (Icon)

### 1.3 Blog-Detailseite
- Titelbild, Titel, Veröffentlichungsdatum, Autor
- Volltextinhalt (Rich Text)
- Optionaler eingebetteter Instagram-Post-Link

### 1.4 Terminkalender (öffentlich)
- Monats-/Listenansicht, gespeist aus Google-Calendar-Sync
- Klick auf Termin → Detail-Panel (Titel, Zeit, Ort, Beschreibung)
- Zeitraum-Filter „Alle Zeiten / Bevorstehend / Vergangen“ und Sortierung „Neueste zuerst / Nächste zuerst“ (#910): wirken clientseitig auf die geladenen Einträge; „Bevorstehend“ wählt „Nächste zuerst“ vor, „Vergangen“ „Neueste zuerst“; heutige Termine gelten als bevorstehend (Europe/Berlin)

### 1.5 Support & Spenden
- Kurzerklärung Spendenzweck
- Spenden-CTA (PayPal-Button/strukturierter Support-Info-Block)

### 1.6 Download-Bereich
- Liste der Formulare/PDFs (Mitgliedsantrag etc.) mit Download-Icon

### 1.7 Rechtliches (Satzung / Datenschutz / Impressum)
- Einfache Textseiten mit Sprunganker-Navigation (Inhaltsverzeichnis links, Text rechts)

### 1.8 Login / Registrierung (Onboarding via Invitation)
- Login-Screen: E-Mail/Passwort-Formular + "Mit Google anmelden"-Button
- Registrierung-per-Invitation-Screen: Token wird aus Link vorbefüllt, Formular zur Kontoerstellung (Passwort setzen), Fehlerzustand "Token ungültig/abgelaufen"

---

## 2. Mitgliederbereich (Members Area)

### 2.1 Mitglieder-Dashboard
- Begrüßung, Kurzübersicht: eigene offene Ausleihen, anstehende Schichten, eigene offene Gesuche; „Interner Newsroom“ nur, wenn es veröffentlichte interne Beiträge gibt (#925). Keine Vereinszahlen ohne persönlichen Bezug: Marktplatz-Kachel und Kalender-Karte entfallen (`/markt`, `/news` bleiben über Navigation/Schnellzugriff erreichbar)
- Card „Meine Spiele“ (#927): Anzahl der aus BGG importierten Spiele und davon „For Trade“ (bei 0 ausgeblendet); Klick öffnet denselben Dialog wie die Profilkarte „Meine privaten Spiele“. Ohne Import graues Overlay mit Hinweis auf die Funktionen, die ein BGG-Import freischaltet (Wunschliste „Das möchte ich spielen“, „For Trade“-Liste, private Leihangebote bei Events)
- Schnellzugriffs-Kacheln zu Ludothek, LFG, Kalender, Marktplatz
- Kachel „Gesuche zu deiner Wunschliste“ (#926): Anzahl offener, zukünftiger Gesuche mit freiem Platz zu einem Spiel auf der eigenen Liste „Das möchte ich spielen“ (ohne eigene Gesuche und ohne Gesuche, bei denen man schon Teilnehmer ist); bei 0 ausgeblendet, Klick → `/lfg`. Die Kachel „Offene Gesuche – von dir“ bleibt

### 2.2 Interner Newsroom
- Wie 1.2, aber Feed mit "nur intern"-Kennzeichnung, kein Gast-Zugriff

### 2.3 Interner Kalender (konsolidiert in `/news`, #209)
- Keine eigene Seite mehr — `/news` (1.4) zeigt öffentliche und interne Termine bereits gemeinsam, gesteuert über die "Nur interne anzeigen"-Filterleiste (sichtbar nur mit `news:internal:view`)
- Ausgetretene Mitglieder haben dadurch keinen separaten Kalenderzugriff mehr (bewusste Konsequenz der Konsolidierung, siehe `docs/mitglieder-konzept.md`)

### 2.4 Mein Profil
- Formular: Name, E-Mail, Bankdaten (maskiert, editierbar), verknüpfte Konten (BGG-Username, BGA-Username)
- DSGVO-Hinweis-Box, Button "Konto löschen" (führt zu Anonymisierungs-Dialog mit Warnhinweis)

### 2.5 Spielergesuche (LFG) — Übersicht
- Liste offener Gesuche: Spieltitel-Cover, Ersteller, Termin, Teilnehmerzähler ("3/5"), Status-Badge (Offen/Geschlossen)
- Filter nach Datum/Spiel
- CTA "Gesuch erstellen"
- Zwei Tabs (`?tab=`): „Gesuche“ (Standard) und „Das möchten andere spielen“ (#929): Titel von den Want-to-play-Listen anderer Meeples (ohne eigenen Eintrag, ohne Anonymisierte). Karte mit Cover (Zoom), Titel → Spieledetailseite (neuer Tab), Zähler-Badge, Pill „Offenes Gesuch“, „+“/„−“ für die eigene Liste, Akkordeon mit „Gesuch erstellen“ (Spiel vorbelegt) und Interessierten (Kontakt-Dialog). Titelsuche, Sortierung (Anzahl Meeples, BGG-Wertung, Ausleihen, Exemplare, zuletzt ausgeliehen, A–Z), Filter (interessiert mich auch / ich habe / Vereinsspiele), „Mehr laden“

### 2.6 Spielergesuch erstellen/Detail
- Formular: Spiel auswählen (Suchfeld mit Cover-Vorschau), Titel, Beschreibung, Datum, max. Teilnehmer
- Detailansicht: Teilnehmerliste mit Avataren, Beitreten/Verlassen-Button, "Gesuch voll"-Zustand

### 2.7 Ludothek — Spielsuche (zwei Projektionen)
- Eine Komponente, zwei Sichten: **öffentlich** ohne Standort, Zustand und Personen; **intern** (eingeloggt) zusätzlich mit Standort-Kette, Zustand und Verantwortliche:r
- Suchleiste (matcht auch Verlag/Autor, #205) + Filter (Spieleranzahl, Spieldauer, Komplexität/Gewichtung, Mechanik, Erstveröffentlichung von/bis); intern zusätzlich Zustand, "ist ausgeliehen", "bei Meeple X"
- **Alle Filter liegen in `searchParams`** und werden serverseitig angewendet, damit jede Filterkombination als Link teilbar ist
- Ergebnis-Grid: Spielkarten (Cover, Titel, Spieleranzahl, Dauer, Verlag); Listenansicht zusätzlich mit Verlag, nicht in der Kompakt-Ansicht (#205); intern Zustands-Badge (frei / ausgeliehen / Wartung / nicht erfasst)
- **Sprachneutral**-Badge für Titel mit BGGs Language-Dependence-Level 1 (kein notwendiger Text, #188)
- BGG-Rating-Hexagon (Farbskala Dunkelrot–Dunkelgrün, Tooltip mit deutscher Bedeutung) auf Karten-/Listenansicht, sofern vorhanden; Default-Sortierung absteigend nach Rating, Titel ohne Rating am Ende (#214)
- Deinventarisierte Spiele erscheinen nicht

### 2.8 Spiel-Detailseite
- Cover, Metadaten (BGG-Import: Spieleranzahl, Dauer, Gewichtung, Rating-Hexagon), Beschreibung
- Sprachabhängigkeit (BGGs 5-stufiges Poll-Modell, als Vorschlag beim Import übernommen) und je Exemplar die Regelheft-Sprache(n) (DE/EN/Sonstige, Mehrfachauswahl, #188)
- Intern zusätzlich: **Standort-Kette** (Spiel → Karton → Regal → Verwahrer), Verantwortliche:r, Zustand, letzte Prüfung
- Intern: **Aufenthalts-Historie** (Vorgang, Ziel, Zeitraum, erfasst von; unbestätigte Aufenthalte mit Herkunftshinweis)
- Aktionen stehen im ⋮-Menü und in den Quick-Actions (`/ludothek/<spiel>/inv-<n>`), das Exemplar-Akkordeon zeigt nur die Historie. Regel und Beschreibungen: `lib/ludothek/copy-actions.ts`. "Ausleihen", "Erhalten", "Weitergeben", "An extern weitergegeben", "Einlagern"/"Umlagern", "Prüfung anfordern"/"Kontrolle eintragen", mit `games:manage` auch "An Vereinsmitglied ausgeben" — je nach aktuellem Aufenthalt. Geht ein Spiel an eine Person, wird „Zum Ausleihen“ oder „Zur Weitergabe“ gewählt (#852)
- Liste der "Erklärbären" mit Erfahrungsstufe (Phase 6)
- Keine Reservierung und keine Leihfrist

### 2.9 QR-/EAN-Scan (kontextabhängig)
- Kamera-Viewfinder-Overlay mit Scan-Rahmen, dazu **immer** ein manuelles Eingabefeld
- Erst scannen, dann werden **nur die möglichen Vorgänge** angeboten:
  - Spiel in einer Einheit → Ausleihen / Umlagern / Prüfen
  - eigenes ausgeliehenes Spiel → Weitergeben / Einlagern
  - Spiel bei anderer Person → "Erhalten" (als Ausleihe oder zur Weitergabe)
  - eigener unbestätigter Aufenthalt → "Bestätigen"
- Unbestätigte Buchungen lassen sich unter „Offene Vorgänge“ ablehnen; der Spielewart klärt auf `/admin/bestand/klaerung` (#856)
- Admin-Dashboard: Bereich „Handlungsbedarf“ (Warning/Danger; Grenzen in `lib/admin/action-needed.ts`) über „Info“; Login-Sperren nur mit `members:manage`, das IBAN-Abruf-Limit sieht nur die betroffene Person (#858)
- Namensregel: echte Halternamen nur mit `games:manage`, sonst Display-Name bzw. "Anonymer Meeple" (#854)
- `/admin/bestand/ausleihen`: Buchungen beim Sammelkonto je Notiz gruppiert, mit "Gebucht von" und "Zuweisen" an ein Vereinsmitglied; `/admin` zeigt dafür eine Warn-Karte
  - Einheiten-QR → Inhalt anzeigen, Spiel einlagern, Einheit umlagern
  - unbekannter Code → "nicht im Bestand", bei `games:manage` mit Anlage-Link (EAN vorbefüllt)
  - mehrere EAN-Treffer → Auswahlliste (die EAN kennzeichnet das Produkt, nicht das Spiel)
- **Serienmodi** für Reihenarbeit: "Einlagern in \<Einheit\>" und "Prüfen" halten das Ziel für Folgescans fest
- Fehler-Zustände: "Kein Kamerazugriff", "Kein Code erkannt"

### 2.10 Erklärbär-Verzeichnis
- Volles Verzeichnis nur für Admins sichtbar (Permission-Check, kein Rollen-Enum) — Meeple sehen diesen Abschnitt nicht (#210)
  - Als Akkordeon eingeklappt (Default: zu), Klick auf "Erklärbären-Verzeichnis" klappt auf
  - Textfilter oberhalb der Liste (Spieltitel)
  - Switch "Spiele ohne Erklärer anzeigen?", Akzentfarbe wenn aktiv; Default: nur Spiele mit mind. einem Erklärer
  - Je Zeile: Spieltitel + Akzent-Badge mit Erklärer-Anzahl + Lupen-Symbol, das die Erklärbären-Liste des Spiels als Dialog zeigt (`ExplainerListDialogTrigger`, gleiche Komponente wie auf der Ludothek-Detailseite)
- Eigenansicht "Das kann ich erklären:" für alle Meeple, unabhängig vom Verzeichnis:
  - "Neues Spiel hinzufügen"-Button öffnet einen Dialog mit Combobox-Suche über den eigenen Spielbestand (analog `create-lfg-dialog.tsx`) und direkter Auswahl der Erfahrungsstufe (Slider); erst beim Bestätigen wird der Eintrag angelegt
  - Textfilter oberhalb der Liste zum Suchen innerhalb der eigenen Einträge
  - Quick-Edit je Eintrag: Erfahrungsstufen-Slider + destruktiver Entfernen-Button mit Bestätigungsdialog
  - "Alle Spiele entfernen" (destruktiv, mit Bestätigungsdialog) unterhalb der Liste, sobald mindestens ein eigener Eintrag existiert

### 2.11 Event-Helferplan — Übersicht
- Event-Auswahl, darunter Schichtplan-Tabelle (Zeit × Schicht-Typ: Theke/Kasse/Leihe)
- Eigene Zusagen hervorgehoben, Status-Badges "Bestätigt"/"Vorläufig"
- Button "In Schicht eintragen" je freiem Slot
- Eigener Abschnitt "Ich bin heute als Erklärbär da": Anwesenheits-Toggle für das ausgewählte Event, sichtbar für Meeples mit mindestens einem Erklärbär-Profileintrag — kein Schicht-Slot, siehe 2.10

### 2.12 Ersatzteillager
- Grid "Ausschlacht"-Spiele/Teile (`boardGameId: null` = "Allgemeines", kein Dummy-`BoardGame`-Datensatz), Zustand, Kurzbeschreibung
- Abhol-Hinweis (Verwahrer-Anzeigename)
- Anlage eigenständig oder per Checkbox aus der Deinventarisierung, Verwaltung durch `games:manage`
- Auf `/markt` neben 2.13 angezeigt, fachlich getrennt vom event-gebundenen Bring & Buy Flohmarkt (3.7, #211)

### 2.13 Kleinanzeigen-Marktplatz
- Grid Verkaufsartikel: Bild(er), Titel, Zustand, Preis, Verkäufer
- Filter (Preis, Zustand)
- Detailseite mit Bildergalerie, Beschreibung, Direktkontakt-Button (Mail/Telegram)
- CTA "Anzeige inserieren" → Formular (Bilder-Upload, Titel, Zustand, Preis, Beschreibung), eigene Anzeigen bearbeitbar/löschbar
- Enthält **kein** Bring & Buy Flohmarkt-Self-Service mehr (#211) — der event-gebundene Bring & Buy Flohmarkt wird ausschließlich über die Kassenansicht (3.7) verwaltet, nicht über eine eigene Sektion auf `/markt`

---

## 3. Admin-Bereich

### 3.1 Admin-Dashboard
- Kennzahlen-Kacheln: aktive Mitglieder, offene Ausleihen, Spiele im Bestand, nicht erfasste Spiele, offene Prüfungen, offene Invitations (kein Überfälligkeits-Widget — es gibt keine Leihfrist)
- Jede Kachel (außer Blob-Speicher) verlinkt auf die dahinterliegende gefilterte Ansicht (#224-Folge): aktive Mitglieder/offene Einladungen → `/admin/mitglieder#mitglieder` bzw. `#einladungen`, offene Ausleihen → `/ludothek?ausgeliehen=1`, nicht erfasst/Prüfungen offen → `/admin/bestand?filter=…` (vorselektierter Schnellfilter), aktive Events → `/admin/events`
- Schnellzugriff: Mitglied einladen, Spiel anlegen, Event erstellen

### 3.2 Mitgliederverwaltung
- Tabelle aller Meeples (Name, Status, Beitrittsdatum, Austrittsdatum)
- Aktion "Neues Mitglied anlegen" → löst Invitation-Flow aus (siehe flow.md #2)
- Invitation-Liste mit Status (offen/verwendet/abgelaufen) + Aktion "Widerrufen"

### 3.3 Blog-/Termin-Redaktion (Moderator)
- Editor (Rich Text, Titelbild-Upload, Veröffentlichungsdatum)
- Checkbox "Auch auf Instagram teilen" + Status-Anzeige (Warteschlange/Erfolgreich/Fehlgeschlagen, Retry-Button)
- Termin-Formular getrennt oder kombiniert (Titel, Zeit, Ort, öffentlich/intern-Toggle)

### 3.4 Spielebestand-Verwaltung
- Tabelle aller `BoardGame`-Einträge (ein Datensatz je physischem Spiel) mit Standort-Kette, Zustand, letzter Prüfung und Prüf-Flag; Aktion "Neues Spiel via BGG-ID importieren" (zeigt Vorschau: Cover, Metadaten vor Bestätigung)
- EAN-Feld mit Prüfsummen-Validierung; mehrfach vergebene EAN ist erlaubt und erzeugt nur einen Hinweis
- Filter "ungeprüft", "Mangel", "nicht erfasst"; deinventarisierte Spiele standardmäßig ausgefiltert, per Umschalter einblendbar
- Deinventarisierungs-Dialog: Grund angeben, Bestätigung mit Hinweis "Aufenthalts-Historie und Standort bleiben erhalten"
- **Titel zusammenführen** (#890): „Zusammenführen mit …“ im Exemplar-Menü der Bestandsliste, auf der Seite „Korrekturen“ und bei einer BGG-ID-/EAN-Kollision im Titel-Editor. Es bleibt der Titel mit mehr Exemplaren mit Inventarnummer (bei Gleichstand der Ausgangstitel); leere Felder werden übernommen, abweichende Werte entscheidet der Spielewart. Alle Verweise (Exemplare, Sammlungseinträge, Leihen, Erklärer, Versionen, EANs …) wandern mit, der andere Titel wird gelöscht.
- **Korrekturen** (`/admin/bestand/korrekturen`, `games:manage`, #893, Epic #1009): Arbeitsfläche zum Nachpflegen. Eine Zeile je Titel mit Bild, BGG-ID, Titel, Sekundärtitel, EAN (mit Anzahl), Exemplaren, „…“-Menü und Link zur Spieldetailseite; Suche über Titel, Sekundär- und Alternativtitel.
  - Bestandsfilter, mehrfach wählbar: Vereinsbestand (Standard, nicht archivierte Exemplare), private Exemplare (nur sichtbar geschaltete Sammlungen, ohne Namen, nur lesbar), ohne Exemplare (ohne Katalog-Stubs).
  - Vollständigkeitsfilter: alle, nur unvollständige (Standard: ohne BGG-ID, EAN oder Bild, oder Vereinsexemplar ohne Version, Regelheft-Sprache oder Inventarnummer), ohne BGG-ID, ohne EAN, ohne Bild, Exemplar ohne Version, Exemplar ohne Sprache.
  - Das Titelbild lässt sich per Klick vergrößern. „…“ → „Bearbeiten“ öffnet den Titel- bzw. Exemplar-Dialog. Der Seitenknopf „Bearbeiten“ schaltet alle Zeilen in den Bearbeiten-Modus; gespeichert wird beim Verlassen des Feldes (Auswahllisten sofort). Währenddessen bleibt die Trefferliste stehen. Je Titel: BGG-ID (Eingabe oder BGG-Suche, ohne Neu-Import der Stammdaten), EANs (Eingabe, Suche, Kamera), Alternativtitel; „Zusammenführen mit …“ im Menü. Je Vereinsexemplar: Version, Regelheft-Sprachen, fehlende Inventarnummer (mit Rückfrage), Deinventarisieren.
  - Gehört eine BGG-ID oder EAN schon einem anderen Titel, wird sie nicht gespeichert; der Dialog zeigt beide Titel und bietet „Zusammenführen“ oder „Verwerfen“.
  - **EAN-Serienscan**: QR-Code des Exemplars → EAN → nächstes Exemplar, daneben eine Liste mit einer Zeile je gescanntem QR-Code (Titel, EAN, Ergebnis). Nach jedem Scan 2 Sekunden Pause mit Countdown. Mit Scanner-Protokoll (Gerät, Videoauflösung, Fehlversuche, Format, Kamerafehler) zur Eingrenzung von #571.
- **Inventarnummer** (#1012): Exemplare dürfen ohne Nummer inventarisiert werden; eine vergebene Nummer ist weder änderbar noch entfernbar (`updateGameCopy`, im Exemplar-Dialog gesperrt).
- **Bestands-Export** (`games:manage`, #198, #899, #905): Splitbutton auf `/admin/bestand`. „CSV-Export“ exportiert sofort mit der auf dem Gerät gespeicherten Konfiguration, sonst mit der Standard-Konfiguration (neun Spalten, ohne Deinventarisierte). Der Pfeil öffnet „Erweiterter Export“: Spalten einzeln wählbar, Filter (Status, Zustand, Durchschaltknöpfe für Prüfung, letzte Prüfung, EAN, BGG-ID, Wert und Art, Standort/Person per Autovervollständigung), Vorschau der ersten fünf Zeilen mit Gesamtzahl. Die Kopfzeile der Vorschau lässt sich per Drag & Drop ordnen (gilt für die CSV) und per Klick sortieren (aufsteigend, absteigend, aus, mehrere Spalten). Gespeichert wird nur mit dem Haken „Konfiguration auf dem Gerät speichern?“ im `localStorage`, beim Abmelden ist sie weg. Konfiguration: `BestandExportConfig` (`lib/ludothek/bestand-export-config.ts`), vom Server bei jedem Aufruf neu normalisiert; Vorschau und CSV nutzen dieselbe Tabelle (`loadBestandExportTable`).
- **Export fehlender Daten** (`games:manage`, #1025): derselbe Splitbutton auf `/admin/bestand/korrekturen`, unabhängig von Suche und Filtern der Seite. Eine Zeile je nicht archiviertem Vereinsexemplar, dem mindestens eine gewählte Angabe fehlt (ODER). Standard: BGG-ID, EAN, Inventarnummer, Version, Regelheft-Sprache, Standort („Nicht erfasst“); zuschaltbar: Wert, Erhalten am, Nie geprüft. Das Titelbild zählt hier nicht. Fehlende Werte bleiben leere Zellen; neun Standardspalten inklusive Edition/Version und Portal-Link. „Erweiterter Export“: Lücken mit Trefferzahl (eine neu gewählte bringt ihre Spalte mit), Spalten, Filter (Status, Zustand, Art, Standort/Person), „Sortieren nach“ (Spielname, Inventarnummer, verantwortliche Person; Klicks auf die Kopfzeile gehen vor, Gleichstand immer nach Spielname), Vorschau, optionales Speichern im `localStorage`.

### 3.4a Aufbewahrungseinheiten-Verwaltung
- Tabelle aller Kartons und Regale (Code, Art, Label, Standort-Kette, Verwahrer, Anzahl Spiele)
- Detailansicht: Inhalt, Bewegungshistorie (`StorageUnitMove`), Aktionen (bearbeiten, Eltern-Einheit setzen, stilllegen — nur wenn leer)
- **Etiketten-Druckansicht**: QR-Raster für Einheiten, QR-Inhalt ist der reine Code (`OM-E-0001`; alte `OM-BOX-…`/`OM-SHELF-…` gelten als Alias weiter, #1120) — domainunabhängig und offline lesbar
- Rückholliste "Bestände bei ausgetretenen Mitgliedern"

### 3.5 Vollständigkeitsprüfung (Prüfbogen)
- Scan-Serienmodus "Prüfen": Spiel scannen → Zustand bestätigen oder Mangel melden (Notiz ist Pflicht)
- Bestätigung setzt `lastCheckedAt` und löscht das Prüf-Flag; ein Mangel setzt den Bestandsstatus auf `MAINTENANCE`
- Zustand bestätigen und Mangel melden darf **jedes** Mitglied; Mängel schließen erfordert `games:manage`
- Prüfbedürftige Spiele bleiben ausleihbar

### 3.6 Event- & Schichtplanung (Admin)
- Event anlegen/bearbeiten
- Schicht-Editor: Schicht-Typen (Theke/Kasse/Leihe) mit Zeitfenstern und Kapazität anlegen
- Übersicht Füllstand je Schicht (besetzt/frei/vorläufig)

### 3.7 Bring & Buy Flohmarkt — Kassenansicht
- Such-/Scanleiste für Artikel
- Artikelliste mit Status-Toggle (FOR_SALE → RESERVED → SOLD)
- CSV-Massenimport-Dialog (Datei-Upload, Vorschau-Tabelle vor Bestätigung) — einziger Weg, neue Artikel anzulegen; es gibt keine Mitglieder-Self-Service-Anlage mehr (#211)
- Zugriff über `events:manage`-Permission oder eine aktive Kasse-Schicht des jeweiligen Events (ADR 0006) — kein dauerhafter Nav-Link für Meeples ohne Admin-Rolle
- Voraussetzung, damit ein Event überhaupt einen Bring & Buy Flohmarkt hat: Flag `Event.hasBringAndBuyMarket`; im Gäste-Bereich (3.8) sichtbar, sobald das Event höchstens 30 Tage in der Zukunft liegt (oder bereits läuft)

### 3.8 Mobiler Gäste-Modus (Event vor Ort)
- Reduzierte, touch-optimierte Ansicht für Tablet/Smartphone am Eingang
- QR-Scan → sofortige Spielinfo-Karte (Cover, Kurzregeln, YouTube-Erklärvideo-Link, anwesende Erklärbären)
- Filterbare "Was ist gerade frei?"-Liste nach Spieleranzahl
- Bring & Buy Flohmarkt-Sektion nur sichtbar, wenn das Event `hasBringAndBuyMarket` gesetzt hat und innerhalb der nächsten 30 Tage liegt (#211) — sonst entfällt der Abschnitt vollständig

---

## Priorisierung nach Roadmap (für Mockup-Reihenfolge)

Gemäß [roadmap.md](roadmap.md) zuerst mocken:

1. **Phase 1:** 1.1–1.3, 1.6, 1.7 (Public, Mock-Daten)
2. **Phase 2–3:** 1.4, 1.5, 1.8, 3.3 (Auth, Content, Instagram)
3. **Phase 4:** 3.4 (Basis-Ludothek, BGG-Import, Deinventarisierung)
4. **Phase 5:** 2.1–2.10, 3.2 (Mitgliederbereich, Scan, LFG)
5. **Phase 6:** 2.11, 3.5, 3.6, 3.7, 3.8 (Events, Helferplan, Flohmarkt)
6. **Phase 7:** 2.12, 2.13 (Ersatzteillager, Kleinanzeigen, Nice-to-Haves)
