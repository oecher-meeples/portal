# 📊 Datenmodell

Beschreibt das Datenmodell der Plattform der *Oecher Meeples Ludothek*. Maßgeblich ist [`prisma/schema.prisma`](../prisma/schema.prisma) — dieses Dokument erklärt Zusammenhänge, die dort nicht sichtbar sind.

Jede Tabelle ist mit ihrem Stand markiert:

- **✅ migriert** — existiert in der Datenbank
- **🔜 Phase 5** — beschlossen, noch nicht migriert (siehe `.claude/plans/phase-5-mitglieder-scan-execution-plan.md`)
- **📋 später** — nur Skizze, Details noch offen

Die Fachsprache (Meeple, Aufenthalt, Aufbewahrungseinheit, Ausleihe, Weitergabe, …) definiert [`CONTEXT.md`](../CONTEXT.md) und ist im Code verbindlich.

---

## 1. Benutzer und Berechtigungen

**Benutzerkonten** liegen in den better-auth-Tabellen `auth_users`/`auth_accounts`/`auth_sessions`/`auth_verifications` (Prisma-Modelle `AuthUser` …, self-hosted seit [ADR 0015](adr/0015-self-hosted-better-auth-statt-neon-auth.md); vorher Neon Auths Schema `neon_auth`). Fachtabellen verweisen bewusst **ohne** Fremdschlüssel darauf — die Verknüpfung ist überall ein reines String-Feld (`neonAuthUserId`, Name historisch), damit Fachdaten nicht an das Datenmodell der Auth-Library gekoppelt sind. Rollen und Rechte liegen in eigenen Tabellen, damit sie ohne Abhängigkeit vom Auth-Anbieter erweiterbar sind.

Berechtigungen sind **nicht** als Rollen-Rangordnung modelliert, sondern als Permissions, die Rollen zugeordnet werden. Eine Person kann mehrere Rollen haben; geprüft wird immer die Permission, nie die Rolle.

```mermaid
erDiagram
    Permission {
        String id PK
        String key UK "z. B. games:manage"
        String description
    }

    Role {
        String id PK
        String name UK "admin, moderator, mitglied, kassenwart"
        String description
    }

    RolePermission {
        String roleId PK "FK"
        String permissionId PK "FK"
    }

    UserRole {
        String neonAuthUserId PK "kein FK — AuthUser.id"
        String roleId PK "FK"
    }

    Invite {
        String id PK
        String token UK
        String email "null = ungebunden"
        String createdByUserId
        DateTime createdAt
        Int expiresIn "Minuten-Offset"
        DateTime expiresAt
        DateTime redeemedAt
        DateTime revokedAt
    }

    Role ||--o{ RolePermission : "hat"
    Permission ||--o{ RolePermission : "gilt für"
    Role ||--o{ UserRole : "zugewiesen an"
```

| Tabelle | Stand |
|---|---|
| `permissions`, `roles`, `role_permissions`, `user_roles` | ✅ migriert |
| `invites` | ✅ migriert |
| Rolle `kassenwart` + Permission `bank:read` (Seed) | ✅ migriert |

Eine Einladung (`Invite`) gibt es in zwei Ausprägungen, unterschieden allein über `email`: **gebunden** (`email` gesetzt, lowercased) ist genau einmal einlösbar und muss beim Einlösen case-insensitiv mit der eingegebenen E-Mail übereinstimmen; **ungebunden** (`email = null`, in der Admin-Oberfläche als „\*" angezeigt) ist beliebig oft einlösbar bis Ablauf oder Widerruf, ohne Protokollierung von `redeemedAt`. `expiresIn` speichert die vom Admin gewählte Gültigkeitsdauer als Minuten-Offset, damit „Verlängern" sie später erneut anwenden kann. Wer eine Einladung einlöst, wird dadurch Mitglied — es gibt keinen Mitgliedsdatensatz vor der Registrierung.

---

## 2. Redaktionelle Inhalte

Blogbeiträge und Termine liegen in **einer** Tabelle, unterschieden über `type`. Der Beitragstext ist Markdown. Termine kommen zusätzlich aus einem öffentlichen ICS-Feed und werden nicht persistiert — nur redaktionell angelegte Termine liegen in `posts`.

`internal` markiert Beiträge, die nur eingeloggte Mitglieder sehen. Die Instagram-Versand-Ergebnisfelder liegen ausgelagert in `PostInstagramDetails` (#318) — `Post.instagram` bleibt die reine Redaktionsentscheidung "soll gecrosspostet werden", der Rest (Status, Retry-Zähler, Fehlertext) hängt 1:1 daran. `status` in `PostInstagramDetails` bildet eine Warteschlange ohne externen Queue-Dienst ab: ein täglicher Cron-Job arbeitet sie ab, `attempts` begrenzt die Wiederholungen.

`PostType.UMFRAGE` (#2) ist ein Blog-Beitrag, der im Freitext auf eine externe Google-Umfrage verlinkt. Die sensiblen Zusatzfelder (Bearbeiten-/Auswertungslink, Deadline) liegen analog in `PostSurveyDetails` und sind ausschließlich im Admin-Editor sichtbar — nie auf der öffentlichen/Mitglieder-Ansicht.

```mermaid
erDiagram
    Post {
        String id PK
        String slug UK
        PostType type "BLOG, TERMIN, TURNIER, UMFRAGE"
        String title
        String excerpt
        String body "Markdown"
        DateTime date
        String author
        String location
        Boolean internal
        Boolean instagram
        String coverImageUrl
    }

    PostInstagramDetails {
        String id PK
        String postId FK UK
        InstagramStatus status "PENDING, QUEUED, POSTED, FAILED"
        String postUrl
        Int attempts
        String lastError
    }

    PostSurveyDetails {
        String id PK
        String postId FK UK
        DateTime deadline
        String editLink "Pflicht bei Veröffentlichung"
        String analysisLink
    }

    InstagramConnection {
        String id PK
        String accessToken
        String igBusinessAccountId
        String pageId
        DateTime expiresAt
    }

    Post ||--o| PostInstagramDetails : "hat"
    Post ||--o| PostSurveyDetails : "hat"
```

| Tabelle | Stand |
|---|---|
| `posts` | ✅ migriert |
| `post_instagram_details` | ✅ migriert |
| `post_survey_details` | ✅ migriert |
| `instagram_connections` | ✅ migriert |

`InstagramConnection` hält genau eine Verbindung für den Vereins-Account; das Long-Lived-Token wird täglich erneuert.

---

## 3. Mitglieder

Ein `Meeple` ist das Mitgliedsprofil und entspricht 1:1 einem Login-Konto. Der Mitgliedschaftszustand wird **aus Datumsfeldern abgeleitet**, nicht gespeichert: aktiv → gekündigt (`resignedAt` gesetzt, `membershipEndsAt` in der Zukunft) → ausgetreten (`membershipEndsAt` erreicht) → anonymisiert.

Bei der Anonymisierung wird das Auth-Konto gelöscht und der `Meeple` behält nur, was die Historie lesbar hält — deshalb ist `neonAuthUserId` nullable, obwohl sonst jedes Profil ein Konto hat.

Die IBAN liegt mit AES-256-GCM verschlüsselt (`ibanEncrypted`); `ibanLast4` liegt im Klartext, damit Listen ohne Entschlüsselung anzeigen können. Jeder entschlüsselte Zugriff erzeugt einen Eintrag in `BankDataAccessLog`.

```mermaid
erDiagram
    Meeple {
        String id PK
        String neonAuthUserId UK "nullable nach Anonymisierung"
        Int memberNumber UK
        String displayName
        String email
        DateTime joinedAt
        DateTime resignedAt "Kündigungsvermerk"
        DateTime membershipEndsAt "Jahreswechsel"
        DateTime anonymizedAt
        String ibanEncrypted "AES-256-GCM"
        String ibanLast4 "Klartext, nur Anzeige"
        String accountHolder
        String bggUsername
        String bgaUsername
    }

    BankDataAccessLog {
        String id PK
        String accessedByMeepleId FK
        String subjectMeepleId FK
        String kind "Einzelanzeige, CSV-Export"
        DateTime at
    }

    LfgPost {
        String id PK
        String title
        String gameTitle "Freitext, keine Relation"
        String description
        DateTime plannedAt
        String dateNote
        String location
        Int maxParticipants
        String createdByMeepleId FK
        Boolean guestsMayBringGuests "#145"
        DateTime closedAt
    }

    LfgParticipant {
        String id PK
        String postId FK
        String meepleId FK "nullable, null = anonymer Gast (#145)"
        String addedByMeepleId FK "wer hinzugefügt hat"
        DateTime joinedAt
    }

    Meeple ||--o{ BankDataAccessLog : "zugegriffen von"
    Meeple ||--o{ LfgPost : "erstellt"
    LfgPost ||--o{ LfgParticipant : "hat"
    Meeple ||--o{ LfgParticipant : "nimmt teil"
    Meeple ||--o{ LfgParticipant : "hat hinzugefügt"
```

| Tabelle | Stand |
|---|---|
| `meeples` | ✅ migriert |
| `bank_data_access_logs` | ✅ migriert |
| `lfg_posts`, `lfg_participants` | ✅ migriert |

`LfgPost.gameTitle` ist bewusst Freitext statt einer Relation auf `BoardGame`: Gesuche sollen auch für Spiele möglich sein, die dem Verein nicht gehören. „Voll" und „abgelaufen" werden aus `maxParticipants` und `plannedAt` berechnet, nicht gespeichert.

`LfgParticipant.meepleId` ist nullable — `null` markiert einen anonymen Gast (#145). Der eigene `id`-PK (statt Composite-PK) macht das möglich, da mehrere Gäste pro Gesuch sonst mit `meepleId = null` kollidieren würden. `addedByMeepleId` (immer gesetzt) ist die einzige Quelle für den Anzeigenamen eines Gasts ("Gast von {Name}") — nie Freitext.

---

## 4. Ludothek: Bestand, Aufbewahrung, Verleih

### Titel und Exemplar getrennt (ADR 0008)

`BoardGame` ist der **Titel** — reine BGG-/Produkt-Metadaten, ein Datensatz pro Titel unabhängig davon, wie viele physische Exemplare der Verein davon besitzt. `bggId` ist deshalb `@unique` (nullable). `GameCopy` ist das **Exemplar**: Zustand (`condition`), Inventarstatus, Vollständigkeitsprüfung, Deinventarisierung — alles, was sich pro physischem Spiel unterscheidet. Ein Titel kann beliebig viele Exemplare haben (`GameCopy.boardGameId`, `onDelete: Restrict` — ein Titel mit noch existierenden Exemplaren kann nicht versehentlich mitgelöscht werden). `ean` bleibt auf dem Titel und **nicht eindeutig**: die EAN kennzeichnet das Produkt, nicht das einzelne Exemplar — mehrere Exemplare desselben Titels tragen dieselbe EAN.

Diese Trennung löst den Teil von ADR 0001 ab, der sie ursprünglich verwarf ("nicht wieder vorschlagen, ohne dass es echte Duplikate gibt") — echte Mehrfach-Exemplare (Vereinsbibliothek) und private BGG-Sammlungen (`PrivateGameCollectionEntry`, referenziert ebenfalls den Titel) haben diese Bedingung erfüllt.

`GameCollection` (Grundspiel↔Erweiterung), `ExplainerGame` und `SparePartListing` bleiben auf Titel-Ebene — eine Erweiterung, ein Erklärbär-Profil oder ein Ersatzteil gehört zum Titel, nicht zum einzelnen Exemplar.

Deinventarisierte Exemplare werden nie gelöscht (`GameCopy.status`, `archivedAt`, `archivedReason`), damit die Verleih-Historie erhalten bleibt. Sie sind überall standardmäßig ausgefiltert.

### Sprache: zwei getrennte Achsen

`BoardGame.languageDependence` ist BGGs 5-stufiges `language_dependence`-Community-Poll-Modell (Level 1 „kein notwendiger Text" bis Level 5 „unspielbar in einer anderen Sprache", `null` = nicht erfasst) — beim BGG-Import wird das meistgewählte Level als Vorschlag übernommen, der Admin kann es ändern (#188). Das ist eine Eigenschaft des **Titels**: wie stark ein Spiel überhaupt von Sprache abhängt, unabhängig davon, welche physischen Exemplare der Verein besitzt.

`GameCopy.ruleBookLanguages` ist davon unabhängig eine Eigenschaft des **Exemplars**: welche Sprache(n) das mitgelieferte Regelheft hat (`DE`/`EN`/`OTHER`, Mehrfachauswahl — eine Schachtel bringt oft ein deutsches und ein englisches Regelheft gemeinsam mit).

### Verlag, Autor, Illustrator, Erstveröffentlichung (#205, Epic #490)

BGG kennt mehrere Editionen (`versions=1`) desselben Titels mit potenziell abweichendem Verlag und Product Code je Edition (z. B. deutsche vs. englische Auflage bei unterschiedlichem Verlag). `lib/ludothek/board-game-versions.ts` löst das auf: identisch über alle (bevorzugt auf deutsche Editionen eingeengten, siehe `selectRelevantVersions()`) Versionen → automatisch übernommen; sonst wählt der Admin im Anlegen-Wizard. `BoardGame.yearPublished` ist davon unabhängig immer das älteste Jahr über *alle* Versionen — keine gekoppelte Auswahl mit dem Verlag. Verlag, Autor und Illustrator liegen seit Epic #490 als `Contributor` mit BGG-ID über die Zwischentabelle `BoardGameContributor` (Rolle `PUBLISHER`/`AUTHOR`/`ILLUSTRATOR`) statt als String-Listen am Titel. Eindeutigkeit über `Contributor.dedupKey` (`bgg:<id>` bzw. `name:<normalisierter Name>`, siehe `lib/ludothek/taxonomy/normalize.ts`). Autoren kommen direkt aus BGGs `boardgamedesigner`-Links am Haupt-Item, nicht aus den Versionen.

### Mechaniken und Kategorien (Epic #490 Strang B)

Mechaniken (`boardgamemechanic`) und Kategorien (`boardgamecategory`) liegen als `Tag` (Typ `MECHANIC`/`CATEGORY`) mit BGG-ID über die Zwischentabelle `BoardGameTag` statt als String-Listen am Titel. `Tag.name` ist der englische BGG-Originalname und nicht umbenennbar, `Tag.displayName` die unter `/admin/tags` pflegbare deutsche Anzeige (leer → `name`). Eindeutigkeit über `Tag.dedupKey` mit Typ-Präfix (`MECHANIC:bgg:<id>` bzw. `MECHANIC:name:<normalisierter Name>`), weil BGG-IDs nur je Typ eindeutig sind. Die deutschen Startwerte kommen aus `prisma/seed-data/tag-display-names.ts` (früher feste Übersetzungstabellen); der Seed überschreibt einen gepflegten `displayName` nicht.

Die EAN-Suche bevorzugt einen eindeutig aufgelösten BGG-Product-Code vor der UPCitemdb-Fallback-Suche; ohne eindeutigen Code sortiert der bekannte Verlag die UPCitemdb-Kandidaten nach oben.

### Standort: eine Kette von Aufenthalten

Es gibt **kein Standortfeld**. Wo ein Exemplar ist, steht in `GameHolding`: jeder Aufenthalt zeigt auf genau eines von Aufbewahrungseinheit oder Meeple, hat `startedAt` und optional `endedAt`. Ein partieller Unique-Index (`WHERE endedAt IS NULL`) garantiert genau einen offenen Aufenthalt pro Exemplar (`gameCopyId`), eine `CHECK`-Constraint genau ein Ziel. Ausleihe, Rückgabe, Weitergabe und Umlagern sind derselbe Vorgang: einen Aufenthalt schließen, den nächsten öffnen. Welcher Vorgang ihn geöffnet hat, steht in `origin`.

**Als Ausleihe zählt ein Aufenthalt genau dann, wenn `meepleId` gesetzt ist und `origin` `LOAN` oder `HANDOVER` ist.** Eine Rückgabe an eine Person (`origin: RETURN`) ist damit ausdrücklich keine Ausleihe — wer ein Spiel zum Einlagern annimmt, hat es nicht ausgeliehen. `confirmedAt` ist leer, solange nur die abgebende Seite den Vorgang eingetragen hat.

Aufbewahrungseinheiten sind Kartons, Regale, Fächer und digitale Einheiten — strukturell dasselbe, unterschieden über `kind`. Alle tragen einen Code `OM-E-nnnn` aus einem gemeinsamen Zähler (#1120); frühere Codes (`OM-BOX-…`, `OM-SHELF-…`) stehen in `StorageUnitCodeAlias` und lösen weiter auf. Code und Aliase sind zusammen eindeutig. Eine Einheit kann in einer anderen stehen (`parentUnitId`) und steht am Ende der Kette bei einem Verwahrer. Der Verein hat kein Vereinsheim: Kartons bei Mitgliedern sind der Normalfall, und deren Inhalt gilt **nicht** als ausgeliehen. `keeperMeepleId` und `locationNote` sind unabhängig — ein Karton steht bei Lea *und* dort im Keller.

Wer ein Spiel verantwortet, wird abgeleitet und nie gespeichert: Spiel → Karton → Regal → Meeple. Ebenso der Zustand: frei, ausgeliehen, Wartung oder nicht erfasst.

```mermaid
erDiagram
    BoardGame {
        String id PK
        String title
        String secondaryTitle "zweiter Titel neben title, z. B. deutsch neben englisch (#203)"
        Int bggId UK "nullable — die einzige verlässliche Produkt-Identität"
        String ean "Index, nicht eindeutig — Produkt, nicht Exemplar"
        Int minPlayers
        Int maxPlayers
        Int playTimeMinutes
        Float weight
        Float averageRating "nullable — BGGs Community-Durchschnittsbewertung 0-10 (#214)"
        String imageUrl
        String description
        String explainerVideoUrl
        BoardGameKind kind "BOARDGAME, BOARDGAME_EXPANSION"
        LanguageDependence languageDependence "nullable — BGGs 5-stufiges Poll-Level (#188)"
        Int yearPublished "ältestes Jahr über alle BGG-Versionen (#205)"
    }

    GameCopy {
        String id PK
        String slug UK
        String boardGameId FK
        String condition "einzige Zustandsnotiz"
        RuleBookLanguage_Array ruleBookLanguages "DE/EN/OTHER, Mehrfachauswahl (#188)"
        Boolean needsCompletenessCheck
        DateTime lastCheckedAt
        GameInventoryStatus status "ACTIVE, MAINTENANCE, DEINVENTARISED"
        DateTime archivedAt
        String archivedReason
    }

    StorageUnit {
        String id PK
        String code UK "OM-E-0001"
        StorageUnitKind kind "BOX, SHELF"
        String label
        String parentUnitId FK "Karton steht in Regal"
        String keeperMeepleId FK "Verwahrer"
        String locationNote "Freitext, z. B. Keller links"
        DateTime retiredAt
    }

    StorageUnitMove {
        String id PK
        String unitId FK
        String keeperMeepleId FK
        String parentUnitId FK
        String locationNote
        DateTime startedAt
        DateTime endedAt
        String recordedByMeepleId FK
    }

    GameHolding {
        String id PK
        String gameCopyId FK
        String unitId FK "entweder dies"
        String meepleId FK "oder dies"
        HoldingOrigin origin "INITIAL, LOAN, RETURN, HANDOVER, RELOCATION"
        DateTime startedAt
        DateTime endedAt "leer = aktueller Standort"
        DateTime confirmedAt "leer = von der abgebenden Seite eingetragen"
        String recordedByMeepleId FK
        String note
    }

    Meeple {
        String id PK
        String displayName
    }

    BoardGame ||--o{ GameCopy : "hat Exemplare"
    GameCopy ||--o{ GameHolding : "war/ist"
    StorageUnit ||--o{ GameHolding : "beherbergt"
    Meeple ||--o{ GameHolding : "hat"
    StorageUnit ||--o{ StorageUnit : "steht in"
    Meeple ||--o{ StorageUnit : "verwahrt"
    StorageUnit ||--o{ StorageUnitMove : "wurde bewegt"
```

| Tabelle | Stand |
|---|---|
| `board_games` (Titel: Grundfelder, BGG-Import) | ✅ migriert |
| `game_copies` (Exemplar: `condition`, `needsCompletenessCheck`, `lastCheckedAt`, `status`, `archivedAt`, `archivedReason`, `slug`) | ✅ migriert (ADR 0008, löst den Teil von ADR 0001 ab) |
| `board_games.bggId` `@unique`; `board_games.slug`/`quantity`/`location`/`condition`/`status`/… entfernt | ✅ migriert |
| `storage_units`, `storage_unit_moves`, `game_holdings` (`game_holdings.gameCopyId` statt `boardGameId`) | ✅ migriert |

Spiele, deren Standort noch nie erfasst wurde, liegen in der Einheit „Unsortiert" (`OM-E-0000`, früher `OM-BOX-0000`) — sie behauptet keinen echten Ort und hat keinen Verwahrer; ihr Inhalt ist die Arbeitsliste der Ersterfassung.

---

## 5. Events und Flohmarkt

`Event` ist eigenständig und losgelöst vom öffentlichen/internen ICS-Kalender-Feed (siehe ADR 0004) — der Feed bleibt Ankündigung, das Event die Betriebsgrundlage für Schichten, Erklärbären und Flohmarkt-Artikel. „Beim Event" ist kein eigener Aufenthalts-Zieltyp, sondern die Event-Einheit (`StorageUnit.eventId`): sie existiert nur bei gesetztem `Event.hasClubGames` („Vereinsspiele dabei“, #755; Ausschalten ist blockiert, solange Exemplare im Baum liegen). Spiele in ihrem Baum gelten im Gäste-Bereich als „im Raum" (Standort-Kette über `StorageUnit`-Vorfahren, siehe ADR 0005).

Wer die Flohmarkt-Kasse bedienen oder Artikel freigeben darf, ergibt sich zur Laufzeit aus der Permission `events:manage` oder einer aktiven `ShiftBooking` für eine `KASSE`-Schicht des jeweiligen Events — nicht aus einer eigenen dauerhaften Permission (siehe ADR 0006, `src/lib/events/shift-rights.ts`).

```mermaid
erDiagram
    Event {
        String id PK
        String slug UK
        String title
        DateTime startsAt
        DateTime endsAt
        String location
        HelperPhase helperPhase
        String visibility "PUBLIC, INTERNAL, DRAFT"
        Boolean hasClubGames "Vereinsspiele dabei"
    }

    HelperRole {
        String id PK
        String name UK
        String grantsPermissionKey "optional"
    }

    EventDay {
        String id PK
        String eventId FK
        DateTime date
        DateTime startsAt "optional Öffnungszeit"
        DateTime endsAt "optional Öffnungszeit"
    }

    Shift {
        String id PK
        String eventId FK
        String dayId FK
        String roleId FK
        DateTime targetStartsAt
        DateTime targetEndsAt
        Int capacity
    }

    ShiftBooking {
        String shiftId FK
        String meepleId FK
        Boolean uncertain
        DateTime startsAt
        DateTime endsAt
    }

    HelperAvailability {
        String id PK
        String meepleId FK
        String dayId FK
        DateTime startsAt
        DateTime endsAt
    }

    HelperAvailabilityRole {
        String availabilityId FK
        String roleId FK
    }

    ExplainerGame {
        String id PK
        String meepleId FK
        String boardGameId FK
        String level "WITH_MANUAL, WITHOUT_MANUAL, BY_HEART"
    }

    ExplainerAttendance {
        String eventId FK
        String meepleId FK
    }

    FleaMarketItem {
        String id PK
        String code UK
        String eventId FK
        String sellerMeepleId FK
        String title
        Int priceEuros
        String status "PENDING, FOR_SALE, RESERVED, SOLD"
        DateTime approvedAt
        String approvedByMeepleId
    }

    Event ||--o{ EventDay : "hat"
    Event ||--o{ Shift : "hat"
    EventDay ||--o{ Shift : "an Tag"
    HelperRole ||--o{ Shift : "besetzt als"
    Meeple ||--o{ HelperAvailability : "meldet"
    EventDay ||--o{ HelperAvailability : "an Tag"
    HelperAvailability ||--o{ HelperAvailabilityRole : "wählt"
    HelperRole ||--o{ HelperAvailabilityRole : "gewählt als"
    Shift ||--o{ ShiftBooking : "gebucht von"
    Meeple ||--o{ ShiftBooking : "bucht"
    Meeple ||--o{ ExplainerGame : "kann erklären"
    BoardGame ||--o{ ExplainerGame : "erklärt von"
    Event ||--o{ ExplainerAttendance : "anwesend bei"
    Meeple ||--o{ ExplainerAttendance : "meldet an"
    Event ||--o{ FleaMarketItem : "verkauft bei"
    Meeple ||--o{ FleaMarketItem : "bietet an"

    Meeple {
        String id PK
    }
```

| Tabelle | Stand |
|---|---|
| `events`, `event_shelf_assignments`, `shifts`, `shift_bookings` | ✅ migriert |
| `explainer_games`, `explainer_attendances` | ✅ migriert |
| `flea_market_items` | ✅ migriert |
| `board_games.explainerVideoUrl` | ✅ migriert |
| Permission `events:manage` | ✅ migriert |
| `meeples.telegramHandle`/`signalHandle`/`discordHandle` | ✅ migriert |
| `spare_part_listings` | ✅ migriert |
| `market_listings` | ✅ migriert |
| `private_game_collection_entries` | ✅ migriert (Seed-Daten, kein echter BGG-Sync — siehe `docs/roadmap.md` 7.3); referenziert seit ADR 0008 den gemeinsamen Titel (`boardGameId` FK auf `BoardGame`) statt eigene Titel-Metadaten zu duplizieren — es entsteht **kein** `GameCopy` für Privatbesitz |
