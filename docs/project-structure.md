# Projekt- & Ordnerstruktur

Dieses Projekt trennt Code in **Schichten mit einer festen Import-Richtung** und gruppiert innerhalb der Schichten nach **Fachdomäne statt nach technischer Rolle**.

Zur Begriffsklärung, weil hier zwei verbreitete Vokabulare aufeinandertreffen:

- **Domain Layer im Sinne von DDD** (Geschäftsregeln, ohne jede UI-Kenntnis) ist bei uns **`src/lib/<domäne>/`** — nicht `src/components/`.
- **`src/components/entities/`** ist die *Darstellungs*-Schicht für Fachobjekte. Der Name folgt [Feature-Sliced Design](https://feature-sliced.design/docs/get-started/overview) (`entities`), nicht DDD. Der frühere Name `components/domain/` war irreführend, weil er im DDD-Sinn Geschäftslogik versprach, tatsächlich aber reine Präsentation enthielt.

Dies ist **kein** Feature-Driven Design (FDD) im methodischen Sinn — es gibt keine FDD-Feature-Liste, keine FDD-Rollen und keine FDD-Prozessschritte.

## Schichten & Import-Richtung

```text
src/lib/<domäne>/          DDD-Domain-Layer: Geschäftsregeln, Datenzugriff, Server Actions
        ↑ (UI darf lib benutzen — lib niemals UI)
src/components/
  ui/        →  entities/  →  widgets/  →  feature/  →  layout/
  (fachfrei)    (Fachobjekt   (geteilte    (ein Use     (App-Rahmen)
                 anzeigen)     Use Cases)   Case)
```

**Regel:** Eine Schicht darf nur aus Schichten **links von sich** importieren — niemals nach rechts und niemals seitwärts innerhalb von `feature/`.

Das wird per `import/no-restricted-paths` in [eslint.config.mjs](../eslint.config.mjs) **erzwungen** (Zonen werden zur Lint-Laufzeit aus dem Dateisystem generiert, neue Ordner sind automatisch abgedeckt). Zusätzlich erzwungen:

- `src/lib/**` darf nichts aus `src/components/**` importieren (Domain-Layer bleibt UI-frei).
- `src/components/ui/**` darf nichts aus `src/lib/<domäne>/**` importieren (nur `src/lib/utils/`, das fachfrei ist).
- Kein Feature-Ordner darf aus einem anderen Feature-Ordner importieren.

Aktueller Stand: **0 Verstöße** repo-weit.

## `src/lib/` — Domain Layer (DDD)

```text
src/lib/
├── analytics/  Selbstgehostetes Seitenaufruf-Tracking (`PageView`, keine IP/PII): Beacon-Prüfung + User-Agent-Klassifizierung
│               (`collect.ts`, Schreibseite der Route `/api/analytics/collect`), Aggregationen fürs Admin-Dashboard (`queries.ts`)
├── auth/       better-auth-Instanz + Config (self-hosted, ADR 0015), Session, Tier-Ermittlung, Auth-Client;
│               Permission-Katalog + `PermissionKey`-Typ (`permission-keys.ts`, auch Quelle für `prisma/seed-roles.ts`),
│               Action-Guards mit Mitgliedsstatus-Prüfung (`action-guards.ts`, #522)
├── bgg/        BoardGameGeek-Integration
├── bringbuy/   Flohmarkt-Regeln + Server Actions: Statuswechsel/Warenkorb (`actions.ts`), Token-Anmeldung externer
│               Verkäufer:innen (`external-sellers.ts`), eigene Artikel für Meeple **und** externe Verkäufer:innen
│               (`own-items.ts`) — bewusst hier statt in `components/feature/admin-bringbuy/`, weil sowohl die
│               Kassenansicht als auch die neue Verkäufer-Registrierungsseite (`feature/bringbuy`) darauf zugreifen
│               und die Layer-Regel keinen Cross-Feature-Import erlaubt (#266). Lesefunktionen ohne Guard (Token-Lookup,
│               eigene Artikel, reservierte Warenkörbe) liegen in `queries.ts` **ohne** `"use server"` (#519)
├── content/    News/Content (`CONTENT_TYPE_LABELS` in `content-types.ts`; inkl. `Post.status` DRAFT/PUBLISHED — Entwürfe werden aus jeder öffentlichen/internen Query gefiltert), LFG.
│               **Beitragsbilder (#671):** Modell `PostImage` (`postId` nullable bis zum ersten Speichern, `onDelete: Cascade`), Datei im privaten S3-Präfix `blog-images/`. `post-images.ts` (`postImageUrl`/`extractPostImageIds`/`canViewPostImage`, Body speichert `![Alt](/api/blog-images/<id>)`), `post-images-sync.ts` (`syncPostImages` verknüpft beim Speichern und löscht nicht mehr referenzierte Bilder, `deletePostWithImages`), `post-images-cleanup.ts` (täglicher Cron löscht unverknüpfte Bilder > 24 h). Ausgeliefert nur über `app/api/blog-images/[id]/route.ts` (Sichtbarkeit wie der Beitrag, sonst 404; `?format=jpeg` für Instagram). Newsletter bettet Bilder als `cid:`-Anhänge ein (`lib/newsletter/post-email-body.ts`), Instagram baut aus Cover + Body-Bildern ein Karussell (max. 10, `lib/instagram/queue.ts`). Upload-Actions: `feature/admin-news/post-image-actions.ts`, UI: `post-image-field.tsx`. LFG
├── events/     Events, Schichten, Kapazität, Schicht-Labels. **Helfersichtbarkeit (#676):** `helper-phase.ts` (`HelperPhase`-Labels, `isHelperPhaseAtLeast`, `helperPhasesAtLeast` für Prisma-Filter). `own-bookings.ts` ist die eine Definition "eigene sichtbare Zuweisung" (`/helfer` + Dashboard-Card, #682). `booking-availability.ts` (`isWithinAvailability`, #684), `planning-status.ts` (Event-Cards im Admin-Dashboard, #681; Prozent via `computeCoveragePercent` in `shift-plan.ts`), `shift-capacity.ts` (`computeShiftFillStatus`: "voll" nur lückenfrei, #677), `helper-role-guide.ts` (PDF-Anleitung je Helferrolle als internes `Download`, #672), `helfer-days.ts` (Tagesfilter/Schichtzeit-Grenzen, #674), `shift-defaults.ts` (Default-Ziel-Zeitraum je Tag), `shift-matrix.ts` (Tag×Rolle-Matrix-Diff + Gruppierung nach Tag, #693), `helper-overview.ts` (Helfer-Übersicht: Gruppierung je Person + Auslastung je Tag, #692), `helper-identity.ts` (Meeple-oder-Gast-Identität: `helperKey`/`isGuest`/`helperDisplayName` mit „ (Gast)", Vorrang `meepleId`, #698), `guest-import-csv.ts` + `guest-import.ts` (CSV-Import von Gast-Helfern: Parser im Browser, Upsert über `Guest.nameKey`, #698), `shift-plan-export.ts` (Seitenmodell des Schichtplan-Exports: verschmolzene Blöcke, graue Felder, Rollen ohne Schichtplanung mit `capacity = 0`) + `shift-plan-pdf.ts` (PDF-Rendering mit `pdf-lib`, A4 quer, serverseitig statt Headless-Browser, #697)
├── inventory/  Code-Format (`OM-E-…`, ein Zähler für alle Arten, #1120; `matchesUnitCode` für die Code-Suche mit optionalem Präfix), Einheiten-QR-Download (#1101: Inhalt/Dateiname `unit-qr.ts`, PDF-Etikettenbogen mit Abschnitten `unit-label-pdf.ts`, Baum ab einer Wurzel-Einheit in Abschnitten `label-tree.ts` (#1118), Browser-Download `unit-qr-export-client.ts`), Bestandsregeln, Ersatzteillager-Schreibseite (`spare-part-listings.ts`) und -Leseseite (`spare-parts.ts`)
├── legal/      Rechtliches-Dokumente (Satzung/Datenschutz/Impressum/Beitragsordnung, feste Slugs): PDF-Text-Extraktion
│               ohne Gliederungslogik (`pdf-extract.ts`, via `unpdf`), Zod-Validierung der `sections`-Json-Spalte in `actions.ts`
├── links/      Kuratierte „Wichtige Links" fürs Dashboard (`ImportantLink`) — Reihenfolge nach `createdAt`, keine manuelle Sortierung
├── ludothek/   Titel (`BoardGame`) & Exemplare (`GameCopy`, ADR 0008) & Aufenthalte (Holdings):
│               ├── taxonomy/          Mitwirkende (Verlag/Autor/Illustrator) & Normalisierung/`dedupKey` (Epic #490): Import, Lese-Helfer, Admin-Actions;
│               │                      gemeinsame Upsert-Regel beider Register in `upsert.ts` (BGG-ID vor Name, nachträgliche BGG-ID);
│               │                      Tags (Mechanik/Kategorie, Strang B): `tags.ts` (Schreibseite, BGG-Labels), `tags-read.ts` (Include, Anzeigename),
│               │                      `tag-admin-actions.ts`/`tag-admin-queries.ts` für `/admin/tags`;
│               │                      Versionen (`BoardGameVersion`): `versions.ts` (`upsertBoardGameVersion`, dedupliziert per BGG-Version-ID bzw. Name+Sprachen+Verlage),
│               │                      `version-actions.ts` (gespeicherte Versionen eines Titels + noch nicht gespeicherte BGG-Versionen), `version-label.ts` (Anzeigetext)
│               ├── browse.ts          Lese-Pipeline der Ludothek-Übersicht (#461): Kontext (Rechte, Filter, Event) → Bestand filtern (im Speicher) →
│               │                      `toLudothekGamesPage` (Seite à 48 Titel per `paginateByTitle`, Gast-Strip, Beschreibung gekürzt);
│               │                      geteilt von `app/ludothek/page.tsx` und `loadMoreLudothekGames` (`feature/ludothek/actions.ts`)
│               ├── board-game-versions.ts BGG-Versionen auswerten: deutsche bevorzugen, Verlag/Product-Code auflösen, BGG-Version → `VersionInput`
│               ├── edition-language.ts BGG-Sprachname → Flaggen-Ländercode (Anzeige über `entities/edition-flag.tsx`)
│               ├── board-game-eans.ts  EANs je Titel (#668, ADR 0016): Normalisieren/Validieren, `eanWhere()` für jeden EAN-Lookup, `assertEansAvailable`/`rethrowEanConflict` (eine EAN = ein Titel), `replaceBoardGameEans`
│               ├── ean-search.ts       Quellen-Reihenfolge der Titelsuche: Spielemeta → UPCitemdb-Fallback, markiert vergebene EANs (`takenBy`); Kern in `ean-candidates.ts` (auch `findFreeEans` für den Massenimport)
│               ├── holdings.ts         Zustandsübergänge (ausleihen, weitergeben, zurückgeben) — auf `GameCopy`
│               ├── holdings-external.ts Übergänge mit externem Ziel (#333): an extern weitergeben/ausgeben, Umbuchen, Rückgabe-von-extern-Bestätigung
│               ├── holdings-lookup.ts  Leseseite (Zustand inkl. verfügbar/nicht-verfügbar, Scan auflösen, Verantwortliche)
│               ├── anonymer-meeple.ts  Sammelkonto "Anonymer Meeple" (#333) — Displayname-Konstante + `Member`-Lookup, geteilt mit `prisma/seed.ts`
│               ├── anonymer-meeple-name.ts Nur die Displayname-Konstante, ohne Prisma — client-sicher (Scanner, #540)
│               ├── holding-actions.ts  Server Actions über den internen Übergängen
│               ├── holding-actions-external.ts Server Actions über den externen Übergängen (#333a/b, Umbuchen, Member-Picker)
│               ├── board-game-display.ts  `BOARD_GAME_DISPLAY_SELECT` + `boardGameDisplayFields()` — Titel-Anzeigefelder, geteilt von `query.ts`, `private-collection.ts`, `admin-bestand-rows.ts` (#526)
│               ├── bestand-export-*.ts  Bestands-Export (#905): `-config` (Spaltenkatalog, Filter, Normalisierung, localStorage, clientsicher), `-values` (Wert je Spalte), `-rows` (filtern + sortieren, eine Tabelle für Vorschau und CSV), `-sort`; `bestand-csv.ts` hält nur die Actions
│               ├── export-*.ts         Gemeinsamer Kern der CSV-Exporte (#1025): `-table` (Zellen, Sortierung, CSV), `-edit` (reine Änderungen am Dialog-State), `-config-storage` (Eingaben prüfen, localStorage), `-copy-filters` (Zustand, Standort). UI dazu: `feature/admin-bestand/export-*.tsx`
│               ├── korrekturen-export*.ts  Export fehlender Daten (#1025): `-config`, `-rows`, `korrekturen-export.ts` (Actions)
│               ├── missing-data.ts     Was fehlen kann — eine Definition für „Korrekturen“ und deren Export
│               ├── unit-chain.ts       Einzige Stelle des Kettenaufstiegs: `MAX_UNIT_CHAIN_DEPTH`, `walkUnitChain`, `unitChainLabel`, `findUnitAncestor`
│               ├── board-game-kind.ts  `BOARD_GAME_KIND_LABELS` (Basisspiel/Erweiterung)
│               ├── holding-actions-shared.ts   Von `holding-actions*.ts` und `scanner-actions.ts` geteilte interne Helfer (reine Datei-Größen-Trennung)
│               ├── scanner-dispatch.ts Scanner-Serien (#537): reine Buchungs-Weiche `decideReceive`/`decideTransfer` + Vorauswahl `pickCopyForMode` bei mehrdeutiger EAN
│               ├── scanner-modes.ts    Modi der Scanner-Seite: `parseScannerMode` (URL → erlaubter Modus), Labels, `toCopyChoices`
│               ├── scan-log.ts         Scan-Logs der Scanner-Seite (#574): Kürzen (25/50), Ablauf (24 h/3 Monate), Duplikat nach oben — rein, ohne Storage
│               ├── scanner-actions.ts  Server Actions der Scanner-Serien: `scanReceiveGame`, `scanTransferGame`, `scanValidateTarget`, `scanPickCopy`
│               ├── board-games.ts      Titel-CRUD: anlegen (+ erstes Exemplar), bearbeiten, BGG-Vorschau, Erweiterungs-Zuordnung (GameCollection)
│               ├── game-issue.ts       Prüfbogen-Mangel (#528): Arten + Labels + `condition`-Format, Kontroll-Ergebnis-Labels `GAME_COPY_CHECK_RESULT_LABELS` (rein, client-tauglich)
│               ├── game-copy-checks.ts Kontrolle = Datensatz (#599): `applyCheck` (eine Transaktion für „Vollständig bestätigen" und „Mangel melden"), Status-Regel `statusAfterCheck` (nur „Nicht spielbar" → `MAINTENANCE`), ohne `"use server"` — Guard + Actor in `feature/scan/inventory-actions.ts`
│               ├── game-copy-checks-read.ts  Kontroll-Historie je Exemplar (`loadCheckHistories`, nur `games:manage`)
│               ├── copy-history.ts     Historien fürs Exemplar-Akkordeon (`loadCopyHistories`): Aufenthalte pro Exemplar `take: 16` (15 gezeigt + „ältere"-Flag) + Kontrollen
│               ├── game-copies.ts      Exemplar-CRUD: weiteres Exemplar anlegen, bearbeiten, deinventarisieren, Vollständigkeitsprüfung anfordern (einzeln oder `markUnitForCompletenessCheck` für die direkten Inhalte einer Einheit, #563)
│               ├── browser.ts          Ludothek-Filter, Suche, öffentliche/interne Spielform (inkl. `kind`/Erweiterungs-Referenzen)
│               ├── browser-options.ts  Filter-Optionen: distinct Mechaniken/Kategorien, Dauer-Slider-Grenze
│               ├── filter-registry.ts  Zentrale Definition der Ludothek-Filter (Label, Standard-Sichtbarkeit, „per URL aktiv“) für Zahnrad-Dialog und Panel (#578)
│               ├── range-match.ts      `matchesValueRange` — gemeinsamer Von/Bis-Test für Jahr, Bewertung, Komplexität (#805)
│               ├── query.ts            Bulk-Query für die Ludothek-Browser/Detailseite (ein Eintrag pro Exemplar, Titel-Felder aus `boardGame`-Relation, kein N+1)
│               ├── bgg-id.ts           Parsing: BGG-ID, Mechaniken-Liste (Formularfeld ↔ String[])
│               ├── unit-suggestions.ts Gemeinsame Vorschlagsquelle aller Einlagerungsort-Felder (#1121): Pfad + Code als Anzeige, Suche nur im eigenen Label, im Code und nach „Aliase laden“ in den alten Codes (`unitSuggestions`, `unitMoveTargets`, `matchesUnitOption`, `UNIT_COMBOBOX_SEARCH`)
│               ├── unit-guards.ts      Sperre und „Kann Spiele aufnehmen“ (#1113): greift in `applyUnitMove`, `closeAndOpen` und beim ersten Aufenthalt eines neuen Exemplars; Ziel-Listen filtern über `unitMoveTargets(…, cargo)`/`unitTargets`
│               ├── unit-code-lookup.ts Einheiten-Code oder Alias auflösen (`findUnitIdByCode`), Eindeutigkeit über Code **und** Aliase (`isUnitCodeTaken`), Code-Vergabe (`allocateUnitCode`), Code-Wechsel mit Alias (`changeUnitCode`) — #1120
│               ├── storage-unit-update.ts „Bearbeiten“ einer Einheit samt Code- und Art-Wechsel (#1120)
│               ├── storage-units.ts    Aufbewahrungseinheiten-CRUD (Code explizit oder `allocateUnitCode`, Code-Lookup) — von `admin-einheiten` **und** dem Standort-Feld im Create-Dialog gebraucht, deshalb hier statt in `components/feature/`
│               └── private-collection.ts  Crowdsourced-Suche über `PrivateGameCollectionEntry` — nie im öffentlichen Pfad (`toPublicGame`)
├── markt/      Kleinanzeigen-Marktplatz: Anzeigen-Form, Preis-/Zustand-Filter über `searchParams`
├── spielemeta/ Client der Spielemeta-API (`client.ts`, #668): EAN-Titelsuche + EAN-Lookup, Bearer-Key `EAN_API_KEY`, Fehler als `SpielemetaError`
├── short-id/   QR-Short-IDs (Epic #542, `https://short.oecher-meeples.org/id/<präfix>-<id>`): Präfix-Registry, `buildShortIdUrl`/
│               `parseShortId` (ignoriert alles vor `/id/`), Einheiten-Code-Mapping `e-0001` ↔ `OM-E-0001` (alte `box-`/`shelf-`-Etiketten lösen als Alias auf, #1120), `parseScanEntry`/`shortenScannedText` für Handscanner-Eingaben in Textfeldern (#1076) (`short-id.ts`, rein,
│               client-sicher); Router-Ziel je Präfix und Recht (`resolve.ts`, `resolveShortId`)
├── statistics/ Anonymisierte Auswertungen — Verleih (`loan-stats.ts`), Bestand (`inventory-stats.ts`), Exemplar-Kontrollen pro Berliner Monat (`check-stats.ts`, #599) — reine Zählwerte, keine Meeple-Referenzen
├── members/    Mitglieder, Mitgliedsstatus, Direktkontakt-Links (`contact.ts`), `memberFullName()` (`member-display-name.ts`),
│               `revalidateMemberProfile()` (`revalidate-profile.ts`), IBAN-Reveal-Actions (`iban-reveal-actions.ts`),
│               Einladungsmail (`invite-mail.ts`, #613 — liefert den Fehler zurück statt zu werfen),
│               eine E-Mail-Adresse pro Person (`member-email.ts`, #614: Konflikt-Check, Login-E-Mail zieht mit),
│               Mitgliederimport (#611): `member-import-csv.ts` (Dekodierung UTF-8 → Windows-1252 + Parser, rein, läuft im Browser),
│               `member-import-types.ts` (Vorschau- und Entscheidungstypen),
│               `member-import-families.ts` (Familien aus E-Mail-Gruppen + Verschiebungen, Namensvorschlag, rein),
│               `member-import-decisions.ts` (Zuordnungsregeln, rein — live im Client und erneut auf dem Server),
│               `member-import-preview.ts` (Abgleich mit dem Bestand, `findEmailOwners()` als Batch-Gegenstück zu `findMemberEmailConflict()`),
│               `member-import-commit.ts` (eine Transaktion, Logs ohne Zeileninhalte);
│               `listMissingInviteCandidates()` in `members-without-login.ts` (#622, die jüngste Einladung entscheidet)
├── instagram/  Cross-Posting
├── newsletter/ SMTP-Mailer (`mailer.ts`, nodemailer, ohne `SMTP_HOST` → `MailerError`, #612), Abonnenten beider Quellen — anonym mit Double-Opt-in
│               und Meeple-Profil-Toggle ohne Double-Opt-in (`subscribers.ts`) —, Versand-Queue
│               analog zur Instagram-Queue (`dispatch.ts`), deutsche Kategorie-Labels (`labels.ts`)
└── utils/      Fachfrei: cn(), Datums-Formatter, nav-config (Menüeinträge, Rechte-Filter) und `nav-groups.ts` (Themengruppen in „Administration“ mit Eltern-Seiten unter `/admin/bereich/<gruppe>`, aktiver Eintrag), prisma-Client, `use-blob-upload.ts` (geteilter Blob-Upload-Hook, Browser → SeaweedFS per Presigned POST), `search-params.ts`,
                `require-env.ts` (Pflicht-Env-Var mit klarer Fehlermeldung statt `!`), `rehost-image.ts` (`rehostRemoteImage()`, #1061: fremdes Bild in den Blob-Speicher übernehmen), `remote-image.ts` (`downloadRemoteImage()` mit Größenlimit, Timeout und Formatprüfung), `public-address.ts` (SSRF-Schutz für serverseitige Abrufe), `s3.ts` (S3-Client für SeaweedFS, `putBlob()` → Key),
                `blob-url.ts` (Public-URL ↔ Key, Endpoint/Bucket, ohne SDK/`server-only`), `blob-access.ts` (#112: `PUBLIC_BLOB_PREFIXES`, `signedBlobUrl()`
                (synchrone SigV4-Signatur, 1 h), `toStoredBlobRef()` (Client-Verweis → Key mit Präfixprüfung)); die Prisma-Result-Extension in `prisma.ts`
                liefert private `…Key`-Spalten unter den alten Feldnamen (`profilePictureUrl`, `fileUrl`, `imageUrls`, `iconUrl`, `LfgAttachment.url`)
                als signierte URL, `DbClient` ersetzt `PrismaClient | Prisma.TransactionClient`,
                `blob-upload-token.ts` (Presigned-POST-Upload-Grant mit Größen-/Typ-Policy), `blob-delete.ts` (Blob-Löschung, mehrfach genutzt),
                `action-result.ts` (`toResult`/`actionErrorMessage`/`UserFacingError` — catch-all für Server Actions mit `unstable_rethrow`),
                `sorted-unique.ts` (`sortedUniqueLabels` — Kern von `tagLabelsByType`/`contributorNamesByRole`), `escape-html.ts` (`escapeHtml`, auch Anführungszeichen), `linked-text.ts` (`parseLinkedText` — Markdown- und nackte Links, nur http(s)/mailto; Anzeige über `ui/linked-text.tsx`, #1114), `site-url.ts` (`siteUrl()`), `cron-auth.ts` (`requireCronAuth(request)` für `app/api/cron/*`), `cron-run-log.ts` (`withCronRunLog(job, run)` protokolliert jeden Cron-Lauf, #714)
├── system-updates/  Versionshinweise für `/system-updates` (#1117): liest die GitHub Releases und schneidet den
│               Patchnotes-Abschnitt aus (`releases.ts`); Quelle sind die Dateien in `patchnotes/`, siehe `patchnotes/README.md`
```

Spiel-Cover (#1061, #1070) liegen im öffentlichen Präfix `board-game-covers/`: `ludothek/board-game-covers.ts` (`rehostBoardGameCover` nach jedem Speichern, `releaseBoardGameCovers` löscht nur unreferenzierte Bilder), `board-game-cover-source.ts` (Präfix, `showsSameCover` für den BGG-Abgleich), `board-game-cover-backfill.ts` (Nachlauf im Bestand), `board-game-cover-upload.ts` (eigener Upload, UI `widgets/board-game/cover-field.tsx`). `board-game-title-copy.ts` (#1069) dupliziert einen Titel ohne BGG-ID.

Erweiterungen in der Schachtel eines Basisspiel-Exemplars (#1068, Modell `GameCopyExpansion`) haben kein eigenes Exemplar: `ludothek/copy-expansions.ts` (Auswahl aus BGG, Titel anlegen, Schalter), `copy-expansion-read.ts` (Seite der Erweiterung). `ludothek/inventory-number-swap.ts` (#1064) tauscht Inventarnummern, `edition-filters.ts` (#1060) filtert die Versionsauswahl.

Deutschsprachige **Labels** für Domänen-Enums (`MEMBERSHIP_STATE_LABELS`, `SHIFT_TYPE_LABELS`, …) liegen hier — sie sind Fachvokabular. Wie ein Zustand **aussieht** (Farbe/Tone) liegt dagegen in `components/entities/`.

`BoardGame.kind` (`BoardGameKind`: `BOARDGAME` / `BOARDGAME_EXPANSION`) und das Verknüpfungsmodell `GameCollection` (m:n, zusammengesetzter PK `[baseGameId, expansionId]`) bilden die Beziehung Basisspiel ↔ Erweiterung ab — m:n statt einer einzelnen `baseGameId`-Spalte, weil BGG Crossover-Erweiterungen zu mehreren Basisspielen kennt. Die Zuordnung wird manuell im Admin-Bereich gepflegt (`assignExpansion`/`removeExpansionAssignment` in `board-games.ts`), solange der BGG-Import blockiert ist.

## `src/components/ui/` — fachfreie Primitives

Design-System-Bausteine (shadcn-Stil auf Base-UI) plus fachfreie Bausteine mit Verhalten:

| Baustein | Zweck |
| --- | --- |
| `button`, `input`, `label`, `textarea`, `dialog`, `table`, `tabs`, `badge`, `avatar`, `tooltip`, `separator`, `dropdown-menu` | Primitives |
| `card.tsx` | **Einzige Card-Hülle des Portals** (#580): `Card` im Portalstil (`rounded-lg`, `border`, `p-5`), `size="sm"` (`p-4`) / `"flush"` (ohne Padding, für `divide-y`-Listen, Tabellen, Accordions), `variant="warning"` (gelb, Hinweise mit Handlungsbedarf, #857), `"destructive"` und `"success"` (grün, #876), `layout="tile"` (zentrierte Icon-Kachel). `CardHeader` + `CardAction` stellen Aktionen per Container-Query unter Titel/Beschreibung, wenn der Kopf schmaler als `@md` ist. `CardTitle` rendert `<h2>` (`as="h3"` möglich). Für Hüllen, die kein `div` sind (`Link`, `form`, `li`, Accordion-Root), liefert `cardVariants({ … })` dieselben Klassen. Bewusst eigene Bausteine bleiben: `game-list-row` (randlose Listenzeile) und Innen-/Overlay-Flächen. |
| `filter-reset-row.tsx` | `FilterResetRow` — „Gefiltert auf … · Alle anzeigen“-Zeile für aktive Filter (`/news`, Helferplan) |
| `field.tsx` | `Field` / `TextField` / `TextAreaField` — Label-über-Control-Zeile (ersetzt ~60 handkopierte Wrapper) |
| `password-input.tsx` | `PasswordInput` / `PasswordField` — Passwortfeld mit Augen-Button (Tap = dauerhaft sichtbar, Longpress = solange gedrückt) (#633) |
| `native-select.tsx` | `NativeSelect` — natives `<select>` im `Input`-Stil für Filter, Sortierung, Vorschlagslisten |
| `use-action.ts` | Hook: Server Action ausführen → pending/error; `router.refresh()` nur mit `refresh: true` (#525: Default aus, `revalidatePath` der Action rendert bereits neu) |
| `id-combobox.tsx` | Durchsuchbare Auswahl über `{ id, label }` — Basis von `MeepleCombobox`/`MemberCombobox` und dem Mitwirkenden-Zusammenführen (#520) |
| `action-button.tsx` | Button, der eine Server Action ausführt (ersetzt 8 `Delete…Button`-Wrapper) |
| `action-dialog.tsx` | Dialog-Skelett: Open-State, Reset-on-Close, Error-Slot, Submit-Footer |
| `code-scanner.tsx` + `use-code-scanner.ts` | EAN-/QR-Scanner: Kamera, Status, `onDetected`-Callback — kennt keine Fachdomäne |
| `scan-enter.ts` | `handleScanEnter` — Enter eines Handscanners übernimmt den Text und markiert ihn, der nächste Scan ersetzt ihn (#1076) |
| `use-media-query.ts` | `useMediaQuery(query)` live per `matchMedia`; `useIsMobile()` = unterhalb `md`, SSR-sicher (startet mit Desktop-Variante, #585) |
| `use-pinch-zoom.ts` | Zwei-Finger-Zoom über einem Scroll-Container, nur bei grobem Zeiger; ein Finger scrollt weiter nativ (Schichtplan-Raster, #1053; Namenskürzung `lib/events/helper-short-name.ts`) |
| `use-focus-mode.ts` | Fachfreier Fokusmodus-Kanal: setzt `data-focus-mode` am `<html>` (nur `< md`, Reset bei Unmount/Breakpoint-Wechsel); Header, MobileNav und App-Shell reagieren per `focus-mode:`-Variante (`globals.css`), #587 |
| `use-infinite-scroll.ts` | Generischer Infinite-Scroll-Hook: `{ items, initialCount, step } → { visibleItems, sentinelRef }`, `IntersectionObserver`-Wiring. Mit `onLoadMore`/`cursor`/`hasMore` echtes Server-Nachladen (News #470, Ludothek #461). Im Test: `stubIntersectionObserver()` aus `lib/__mocks__/intersection-observer.ts` |
| `explained.tsx` | `Explained` — Erklärung zu einem Button: Tooltip am Desktop, Longpress auf Touch-Geräten (bucht dabei nichts, #853) |
| `compare-rows-panel.tsx` | `CompareRowsPanel` — feldweiser Abgleich `links ← / → rechts` (BGG-Abgleich, Titel zusammenführen) |
| `date-picker.tsx` + `date-range-picker.tsx` | `DatePicker` / `DateRangePicker` — Datum bzw. Zeitraum; teilen Kalender (`date-picker-calendar.tsx`, `CalendarPanel`), Feld mit Popup (`date-picker-field.tsx`) und Helfer (`date-picker-shared.tsx`), #513 |
| `import-preview.tsx` | `ImportPreview` — Vorschau eines Zeilen-Imports: Zählzeile, Tabelle, Fehler je Zeile (CSV-Importe), #513 |
| `image-preview-dialog.tsx` | `ImagePreviewDialog` — große Bildvorschau, bei mehreren Bildern mit Pfeilen (Marktplatz, `ZoomableThumbnail`) |
| `zoomable-thumbnail.tsx` | `ZoomableThumbnail` — quadratisches Vorschaubild mit Vergrößerungsklick (unbestätigte Übergaben, offene Vorgänge im Dashboard) |
| `card-corner-overlay.tsx` | `CardCornerOverlay` — positioniert Kinder absolut in einer Kartenecke (`top-left`/`top-right`, `z-10`); von `GameCard`, `ContentListRow` genutzt |
| `stop-row-navigation.tsx` | Stoppt den Klick, bevor er in den umschließenden `Link` einer Zeile/Kachel bubbelt — von Grid-/Listen-/Kompakt-Admin-Overlays geteilt |
| `bar-row.tsx` | `BarRow` — beschriftete Balkenzeile (Label, Wert, relativer Balken) ohne Chart-Library; von den Statistiken (inkl. Seitenaufrufe) geteilt |
| `column-chart.tsx` | `ColumnChart` — Säulendiagramm für Zeitreihen ohne Chart-Library (HTML/CSS, Server-Komponente, `sr-only`-Tabelle), #599 |
| `history-list.tsx` | `HistoryList` — Überschrift + Liste mit Limit (Default 5), „Alle anzeigen" lokal, optionaler Hinweis; Aufenthalts- und Kontroll-Historie (#599) |
| `spinner.tsx` | `Spinner` und `LoadingHint` (Zeile „lädt …“ unter einem Feld oder in einem Dialog) — statt `Loader2` pro Feature (#1023) |
| `card-click-affordance.tsx` | Dauerhaft sichtbarer Klick-Hinweis (#876): `CardClickAffordance` (Chevron-Badge am rechten Rand) in jeder Karte mit `CARD_HOVER_CLASS`; `ClippedCardBody` für `size="flush"`-Karten, die dafür `overflow-visible` brauchen |
| `page-heading`, `page-title`, `stat-tile` (inkl. `StatValue`), `status-pill`, `pill-toggle`, `placeholder-media`, `instagram-icon` | Layout-/Anzeige-Primitives |
| `icon-badge` (`ICON_BADGE_CLASS`, `EYEBROW_CLASS`), CSS-Utilities `link-brand` / `brand-underline` (`globals.css`) | Gelb/Schwarz-Kontrast im Lightmode: Gelb nur als Fläche/Unterstreichung, nie als Textfarbe auf Weiß |
| `page-container.tsx` | `PageContainer` — Seiten-Breitendeckel (`variant: "default" \| "wide"`); jede `*-view.tsx` legt ihre eigene Breite fest, statt dass `AppShell` global `max-w-6xl` erzwingt (#398) |

## `src/components/entities/` — Fachobjekte anzeigen

Reine Präsentation: kennt Fachtypen, führt **keine** Datenbeschaffung und **keine** Mutation aus. Jede Datei ist die *einzige* Stelle, die weiß, wie ein Fachobjekt aussieht:

```text
entities/
├── content-card.tsx            News-/Termin-Kachel
├── content-list-row.tsx        News-Listenzeile
├── content-type-badge.tsx      Blog/Termin/Turnier
├── content-timeline-entry.tsx  News-Vollansicht-Eintrag: Cover, Metadaten, vollständiger Markdown-Body (#135)
├── game-card.tsx                Spiele-Kachel (Grid)
├── game-list-row.tsx            Spiele-Zeile (Liste)
├── game-compact-row.tsx         Dichte Spiele-Zeile (Kompakt, nur `games:manage`)
├── related-game-card.tsx        Basisspiel-/Erweiterungs-Referenz: Cover + Titel-Link + Standort (#121/#122)
├── explainer-video.tsx          Erklärvideo; YouTube-Player erst nach Einwilligung (Zwei-Klick, `lib/utils/youtube-consent.ts`, #568)
├── edition-flag.tsx             Sprachflagge einer nicht-deutschen Version (Ländercode aus `lib/ludothek/edition-language.ts`)
├── contact-dialog.tsx            Name → Dialog mit allen Kontaktoptionen (Mail/Telegram) — ersetzt Icon-Zeilen pro Stelle; lädt nie selbst Daten (`meeple`-Prop oder `loadMeeple`-Funktion). Für „nur `meepleId` bekannt": `widgets/contact/meeple-contact-dialog.tsx`; Bild + Name einer Person, Klick auf beides öffnet denselben Dialog (Ausrichtung, Bild/Name ein/aus): `widgets/contact/meeple-contact.tsx` (#962); Erklärbär-Liste: `widgets/explainer/`
├── game-zustand-pill.tsx       frei / ausgeliehen / Wartung (nicht erfasst rendert bewusst nichts, #121)
├── lfg-status-pill.tsx         offen / voll / abgelaufen / geschlossen
├── membership-state-pill.tsx   aktiv / gekündigt / ausgetreten / anonymisiert
├── flea-market-status-pill.tsx Freigabe / Verkauf / reserviert / verkauft
├── unit-lock-marker.tsx        Schloss „gesperrt“ / „nimmt keine Spiele auf“ an einer Einheit (#1113)
└── game-copy-check-result-pill.tsx Kontroll-Ergebnis: vollständig / unvollständig / beschädigt / nicht spielbar (#599)
```

## `src/components/widgets/` — geteilte Use Cases

Ein **Widget** ist ein in sich geschlossener Funktionsblock, der einen kompletten Anwendungsfall abliefert und von **mehreren** Features eingebunden wird. Er gehört keinem davon.

```text
widgets/
├── important-links-grid.tsx  Card-Grid für Link-Kacheln, geteilt von Schnellzugriff (fest) und den admin-kuratierten Wichtige Links (#110)
├── game-holding/
│   ├── game-holding-panel.tsx     Detailseiten-Panel: ausleihen, bestätigen, weitergeben, zurückgeben, einlagern
│   ├── game-actions-menu.tsx      Rechtebasiertes Aktionen-Dropdown für Listen-/Kompakt-Zeilen (#121/#122) — Dialoge werden außerhalb des Menüs
│   │                              gerendert (die Typeahead-Suche des Menüs würde sonst Tastatureingaben in deren Textfeldern schlucken)
│   ├── holding-mini-dialogs.tsx   Ausleihen/Weitergeben/Rückgabe/Umlagern als Mini-Dialoge mit Such-Auswahl oder Scan
│   ├── event-transfer-dialog.tsx  Zum Event hinzufügen / vom Event entfernen aus ⋮-Menü und Quick-Actions (#1045; Zustand `lib/events/copy-event-state.ts`, Buchung `event-copy-transfer.ts`)
│   └── holding-target-picker.tsx  Gemeinsamer Ziel-Picker (Person/Einheit: Suche + Scan) für Panel und Mini-Dialoge (#573); im Panel löst die Wahl sofort aus
├── bringbuy/
│   └── register-external-seller-dialog.tsx  Self-Service-Anmeldung externer Bring & Buy-Verkäufer:innen (#266) — vom Gäste-Bereich (`feature/guest-area`) genutzt, darf aber nicht aus `feature/bringbuy` importieren (Layer-Regel), deshalb hier
├── loan-hint/
│   ├── loan-hint-dialog.tsx               Rückfrage vor jeder Buchung, die eine Ausleihe ergibt: offene Kontrollmeldungen und App-Hinweis (#1075)
│   └── loan-summary-dialog.tsx            Ein Infodialog nach Serien- und Massenbuchungen (#1075)
├── event-loan/
│   ├── use-event-loan-issue.ts            Herausgeben-Ablauf (Direktausgabe, Konflikt, Titel-Auswahl) — von `feature/event-betrieb` und der Ludothek-Detailseite genutzt (#721, #725)
│   ├── use-event-loan-return.ts           Zurücknehmen (direkt oder per Auswahl der offenen Leihen eines Titels)
│   ├── event-loan-notice-dialog.tsx       Rückfrage vor jeder Event-Buchung (#1037): `loan-hint` plus Spielname über dem Kamerabild
│   ├── event-loan-conflict-dialog.tsx     Konflikt: Alte Ausleihe abschließen/löschen, privates Spiel ausgeben, abbrechen
│   ├── event-loan-candidate-picker.tsx    Exemplar-Auswahl (Verein #Nr / Eigentümer · pinv-Nr)
│   ├── event-return-follow-up.tsx         Dialog nach jeder Event-Rückgabe: Weiter, Kontrolle einreichen, Wieder ausgeben (#1079); Actions in `lib/events/event-return-actions.ts`
│   ├── event-loan-issue-dialogs.tsx       Dialog + Picker zu einem `useEventLoanIssue`
│   └── event-loan-dialogs.tsx             Herausgeben-/Zurücknehmen-Dialog samt Hinweisen — Detailseiten-Kopf, ⋮-Menü und Quick-Actions (#1045)
├── want-to-play/
│   ├── shared-interest-meeples-card.tsx  „(X) Meeple möchten das spielen“ (Akkordeon) + `SharedInterestMeeplesGrid` (Avatar + Kontakt-Dialog) — Spieledetailseite (`feature/ludothek`) und LFG-Tab „Das möchten andere spielen“ (`feature/lfg`, #929)
│   ├── want-to-play-button.tsx             „Ich will das auch spielen“ bzw. kompakt „+“/„−“ mit `<Explained>`
│   └── want-to-play-actions.ts             `setWantToPlayMarkAction` (revalidiert `/ludothek` und `/lfg`)
├── private-collection/
│   ├── private-collection-card.tsx    Profil-Karte „Meine privaten Spiele“: BGG-Import, Sichtbarkeit für andere Meeple
│   ├── private-collection-dialog-host.tsx  `usePrivateCollectionDialog()` (Öffnen + Refresh beim Schließen) und `PrivateCollectionDialogHost` — geteilt von Profilkarte und Dashboard-Card „Meine Spiele“ (#927); Daten über `lib/ludothek/own-private-collection-dialog-data.ts`
│   └── private-collection-dialog.tsx  Liste der Privatspiele: Suche, Sortierung, Status-Filter, Version, Event-Freigabe (#122)
├── pending-changes/
│   └── pending-changes-panel.tsx  Offene IBAN-/E-Mail-Änderungsanträge freigeben/ablehnen (#330) — von `/admin/bank` (kind: IBAN) **und** `/admin/mitglieder` (kind: MEMBER_EMAIL) eingebunden, deshalb hier statt in einem der beiden Features
└── board-game/
    ├── board-game-form-values.ts        Form-State ↔ Titel-/Exemplar-Input (`BoardGameFormValues`, `boardGameFormTo…`) — geteilt von allen Formularen unten
    ├── edit-board-game-title.tsx        Titel-Stammdaten-Formularfelder (Titel, EAN, `kind`, BGG-Felder, Spieleranzahl, Beschreibung, …) — EAN per `hideEan` ausblendbar
    ├── edit-board-game-exemplar.tsx     Exemplar-Formularfelder (Version, Regelheft-Sprachen, Mängelvermerk) — pro `GameCopy`, nicht pro Titel
    ├── edition-fields.tsx               Versions-Dropdown: ohne Version / vorhandene / noch nicht gespeicherte BGG-Versionen / manuell (Verlag + Sprache der Version)
    ├── edition-select.tsx               `EditionSelect` (das Versions-Dropdown samt `useUnsavedBggVersions`) — geteilt von `edition-fields.tsx` und der Seite „Korrekturen“ (#1012)
    ├── contributor-names-field.tsx      Namensliste für Mitwirkende mit Register-Abgleich (unbekannte Namen markiert, `knownNames` ausgenommen)
    ├── ean-field.tsx                    EAN-Liste (hinzufügen/entfernen) + Scan-Icon + Mehrfachauswahl aus Suchtreffern (vergebene EANs gesperrt), geteilt von jedem Formular mit EAN-Feld
    ├── edit-board-game-title-dialog.tsx     Titel-Stammdaten bearbeiten (Detailseiten-Header, #121/#122)
    ├── edit-board-game-exemplar-dialog.tsx  Ein Exemplar bearbeiten (Listen-/Kompakt-Zeile, Exemplar-Tabelle)
    ├── edit-board-game-dialog.tsx       Titel **und** Exemplar in einem Formular (Admin-Bestand-Tabellenzeile, Grid-Kachel-Overlay)
    ├── create-board-game-dialog.tsx     Neuen Titel anlegen, Wizard in drei Schritten: BGG-Suche/Import → Angaben prüfen → Exemplar anlegen
    ├── create-board-game-bgg-import-step.tsx  Schritt 1: Suche (Titel/Link/BGG-ID), Trefferliste, Vorschau
    ├── create-board-game-exemplar-step.tsx    Schritt 3: Version, EAN, Exemplar-Felder, Standort
    ├── create-board-game-location-field.tsx  Standort fürs erste Exemplar: Scan-Auflösung gegen Einheiten, Anlegen+Selbstzuweisung bei Fehltreffer, oder direkt „Mir zuweisen“
    ├── add-game-copy-dialog.tsx         Weiteres Exemplar zu einem bestehenden Titel anlegen (ADR 0008)
    ├── deinventorise-board-game-dialog.tsx  Exemplar deinventarisieren, optional ins Ersatzteillager
    ├── game-card-edit-overlay.tsx       Bearbeiten-Button auf der Spiele-Kachel (nutzt `StopRowNavigation`)
    └── assign-expansion-dialog.tsx      Erweiterung ↔ Basisspiel manuell zuordnen/entfernen (GameCollection, `games:manage`, titelbezogen)
```

`GameHoldingPanel`/`GameActionsMenu`/`holding-mini-dialogs.tsx` ("was mache ich mit dem Exemplar in meiner Hand": ausleihen, bestätigen, weitergeben, zurückgeben, einlagern) werden vom Scan-Flow, der Ludothek-Detailseite **und** den Listen-/Kompakt-Zeilen benutzt. `GameHoldingPanel` lag früher in `feature/scan/` und wurde von dort querimportiert — genau der Fehler, den die Schichtenregel verhindert.

Alle `board-game/*-dialog.tsx` werden von mindestens zwei Features eingebunden (`feature/admin-bestand`, `feature/ludothek`, teils `feature/admin-einheiten` für den Standort-Fallback) — deshalb `widgets/`, nicht in einem einzelnen `feature/`-Ordner. Die Server Actions dahinter (`createBoardGame`/`updateBoardGame` in `lib/ludothek/board-games.ts`, `createGameCopy`/`updateGameCopy`/`deinventoriseGameCopy`/`requestCompletenessCheck` in `lib/ludothek/game-copies.ts`, `createStorageUnit` in `lib/ludothek/storage-units.ts`) liegen konsequent in `lib/`, nicht in `components/feature/`, damit `widgets/` sie importieren darf.

## `src/components/feature/` — je ein Anwendungsfall

39 flache Fachdomänen-Ordner (`admin-bestand`, `admin-events`, `event-betrieb`, `lfg`, `scan`, `profil`, `bringbuy`, …). `event-betrieb` (#718, `/event-ausleihe`): Tabs Verleih/Private Spiele/Info/Schichtplan/Auswertung (Schichtplan #1032: nur Ansicht, `shift-plan-*.tsx`, Daten `lib/events/shift-plan-view.ts`, gemeinsames Modell mit dem PDF-Export in `shift-plan-source.ts`/`shift-plan-export.ts`) plus Menü „Spiele bewegen" und Hinweis-Dialog vor jeder Buchung (#1037, `lib/ludothek/loan-hints.ts`), Event-Dropdown (#741) und Admin-Schalter „Event-Test" (#742, liegt auf der Event-Detailseite in `admin-events`, nur ein Test gleichzeitig; Banner in `layout/event-test-banner.tsx`, Cookie-Logik in `lib/events/event-test-*.ts`) (Private Spiele = freigegebene Exemplare ausgeben/zurücknehmen; die frühere Seite `/ausleihe` samt `feature/event-ausleihe/` ist entfernt, #745); `admin-events` zeigt bei „Vereinsspiele dabei“ die Card „Spiele“ (#756, `games-section.tsx`: Event-Einheit, angehängte Einheiten aus `lib/ludothek/event-unit-tree.ts`, Aufräum-Dialog `games-cleanup-dialog.tsx` über `cleanupEventUnit()` in `lib/ludothek/event-unit-cleanup.ts`, #757; Druckseite `app/admin/events/[id]/regal-qr` (#758: `UnitLabelSheet` mit `layout="large"`, Einheiten aus `lib/ludothek/event-label-units.ts`, Raster in `LABEL_LAYOUTS` in `lib/inventory/labels.ts`); Event-Regal anlegen über `insertStorageUnit()` in `lib/ludothek/storage-unit-create.ts`); `admin-bestand` hat die Event-Ausgabe/-Rückgabe-Views nicht mehr — Spiele zum Event und zurück bewegt der Scanner-Modus „Übergeben". „Korrekturen“ (`admin-bestand`, Epic #1009): `title-corrections-view.tsx` (Filter, Dialoge), `use-title-correction-editing.ts` (Bearbeiten-Modus, eingefrorene Trefferliste), `title-correction-row.tsx` / `-title-info.tsx` / `-copy-line.tsx`, `title-collision-dialog.tsx`, `ean-serial-scan-dialog.tsx`; Daten `lib/ludothek/title-corrections.ts`, Filterregeln `title-correction-filters.ts`, feldweises Speichern `title-correction-actions.ts`. `admin-mitglieder-import` (#611) ist bewusst ein eigener Slice neben `admin-mitglieder`: eigene Route (`/admin/mitglieder/import`), eigene Actions, kein Import aus `admin-mitglieder`. Typisches Innenleben:

- `<domäne>-view.tsx` — Smart Component, verdrahtet ui/entities/widgets mit State & Actions
- `actions.ts` — Server Actions dieses Anwendungsfalls
- `*-dialog.tsx`, `use-*.ts` — Teilaspekte desselben Anwendungsfalls

Beispiel `feature/scan/` (Scanner, #538): `scan-view.tsx` ist nur der Rahmen (Moduswahl ↔ `?modus=`, Kamera, manuelle Eingabe) und reicht jeden Code per Ref an den aktiven Modus weiter: `single-scan.tsx` (Einzel-Scan), `receive-series.tsx` (Erhalten), `transfer-series.tsx` (Übergeben: Zielphase, Zielwechsel-Rückfrage, Einheit in Einheit — löst die frühere Einlagern-Serie ab, #539; Umschalter „An Anonymen Meeple weitergeben", #540), `mark-series.tsx` (Kontrolle anfordern) bzw. `check-series.tsx` (Kontrollieren, öffnet `widgets/game-copy-check/pruefbogen-panel.tsx`). Das Serien-Gerüst `use-scan-series.ts` (Entprellen, Sperre während einer Buchung, Vorauswahl per `scanPickCopy`) und `scan-series-log.tsx` (Log, Zähler, Exemplar-Auswahl `CopyChoiceList`) teilen sich alle Serien-Modi. Modus-Liste, URL-Parsing und Ergebnis-Labels liegen in `lib/ludothek/scanner-modes.ts`. Jeder Modus hat genau ein persistentes Log als eigene Card (#574): `use-scan-log.ts` speichert es pro Modus im `localStorage` (Einzel-Scan „Zuletzt gescannt": 25 Einträge/24 h, antippbar; Serien: 50/3 Monate, nicht erneut auslösbar), die Regeln zum Kürzen, Ablaufen und Duplikat-Verschieben liegen in `lib/ludothek/scan-log.ts`, die gemeinsame Hülle ist `ScanLogCard`. Gelöscht wird beim Abmelden über `localStorage.clear()` in `layout/use-sign-out.ts`. Eine gescannte Einheit fragt in „Erhalten" und „Kontrolle anfordern" per `UnitBulkDialog` „Alle Spiele …?" und bucht danach jedes Spiel einzeln (`useScanSeries().bookAll`); in „Übergeben" bietet die Zielwechsel-Rückfrage dasselbe als Option an, weil eine Einheit dort zuerst das Ziel setzt.

Kein Ordner importiert aus einem anderen. Geteiltes wandert nach `widgets/`, `entities/`, `ui/` oder `lib/`.

**Ausnahme `verwendete-bibliotheken` (#117):** `src/app/verwendete-bibliotheken/page.tsx` liegt bewusst außerhalb von `app/rechtliches/[slug]` und `feature/rechtliches/` — die Seite rendert die vollautomatisch generierte `public/THIRD-PARTY-LICENSES.md` (`pnpm run licenses:generate`) direkt zur Request-Zeit über `MarkdownContent`, ist kein `LegalDocument` und taucht nicht im Rechtliches-Editor auf (kein Redakteur bearbeitet sie je). Die rohe `.md`-Datei bleibt zusätzlich unter `/THIRD-PARTY-LICENSES.md` erreichbar.

## `src/components/layout/` — App-Rahmen

`app-shell`, `header`, `sidebar`, `logo`, `theme-provider`, `theme-toggle`, `user-menu`, `brand-watermark`, `version-info` (laufender Stand aus `lib/utils/app-version.ts`, #1017). Reine Struktur/Positionierung; darf als oberste Schicht aus allen anderen importieren.

## `prisma/seed-data/` & `scripts/` — Demo- und Release-Daten

`prisma/seed.ts` legt immer den Grundbestand an; `SEED_PROFILE` wählt danach `develop` (Demo-Daten, lokaler Default) oder `release` (Vereinsbestand, Docker-Default, #603).

- `prisma/seed-data/release-inventory.csv` — bereinigter Vereinsbestand ohne Personendaten (inkl. Wert je Exemplar), erzeugt von `scripts/build-release-inventory.ts` aus dem Export der Tabelle „Inventar Spiele"; `bggId`/`bggMatch` per `scripts/enrich-release-inventory-bgg.ts` vorbefüllt (`exact`/`picked`/`fuzzy`, deutsche Edition bevorzugt, siehe `isGermanVersion` in `lib/ludothek/board-game-versions.ts`), von Hand korrigierbar (`manual`); `unsure` = bewusst ohne BGG-Verknüpfung, trägt der Spielewart nach. Regeln (Zustand → Kontroll-Ergebnis, Platz → Standort, Wert → Cent) in `release-inventory.ts`, Anlage in `prisma/seed-release.ts`.
- `prisma/seed-data/release-board-games.json` — committete BGG-Titeldaten je `bggId` inkl. gewählter deutscher Edition (`release-board-games.ts`); `release-descriptions-de.json` — deutsche Kurzbeschreibungen, gepflegt mit `scripts/release-descriptions-de.ts`, getrennt, damit ein erneuter BGG-Abruf sie nie überschreibt.
- `prisma/seed-data/demo-games.ts` — Demo-Titel inkl. ihrer BGG-Version (`version`); `demo-editions.ts` legt die Version samt Verlagen an und übernimmt bei bestehender DB ältere Demo-Versionen ohne BGG-Bezug.
- `scripts/lib/demo-games-seed-file.ts` — Lesen/Schreiben von `demo-games.ts` und Versionswahl (`pickDemoVersion`), geteilt von `refresh-demo-games-seed.ts` (alle Felder) und `backfill-demo-game-versions.ts` (nur die Version).

## Wartungsregeln

1. **Import-Richtung einhalten** — `ui → entities → widgets → feature → layout`, `lib` nie in Richtung UI. Lint bricht sonst.
2. **DRY ab der zweiten Kopie**: Wird etwas ein zweites Mal geschrieben, wandert es in die passende tiefere Schicht (`ui/` wenn fachfrei, `entities/` wenn Anzeige eines Fachobjekts, `widgets/` wenn kompletter Use Case, `lib/` wenn Regel/Format).
3. **Max. 400 Zeilen pro Datei.** Wird es mehr, entlang der Fachlichkeit aufteilen (Beispiel: `holdings.ts` → Schreibseite + `holdings-lookup.ts` Leseseite).
4. **Dateien unter 100 Zeilen nur, wenn sie mehrfach importiert werden.** Einmalig genutzte Kleinkomponenten gehören in ihren Aufrufer. Begründete Ausnahmen: `layout/*` (jeweils eigener Rahmen-Baustein) und `theme-provider.tsx` (technisch nötige `"use client"`-Grenze).
5. **Colocation**: Tests (`*.test.ts(x)`) liegen neben ihrem Subjekt.
6. **Coverage-Pflicht nur für `lib/` und `actions.ts`**: Die Geschäftsregeln (`src/lib/**`) und Server Actions (`src/components/**/*actions.ts`, also `actions.ts` und `*-actions.ts`) tragen eine Coverage-Schwelle (`vitest.config.ts`, aktuell 80 %). UI-Komponenten und Routen haben bewusst keine — das ist eine Entscheidung (siehe Issue #38), keine Lücke.
test-pr-marker
