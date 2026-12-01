# Arbeitsregeln für dieses Repo

Vollständige Begründung und Ordnerübersicht: [docs/project-structure.md](docs/project-structure.md).
Fachlicher Kontext: [CONTEXT.md](CONTEXT.md).

## Schichten & Import-Richtung (hart erzwungen)

```
src/lib/<domäne>/     ← DDD-Domain-Layer: Geschäftsregeln, Prisma, Server Actions
src/components/
  ui/ → entities/ → widgets/ → feature/ → layout/
```

Eine Schicht importiert **nur aus Schichten links von sich**. Zusätzlich:

- `src/lib/**` importiert **nie** aus `src/components/**`.
- `src/components/ui/**` ist fachlich blind — nur `src/lib/utils/`, nie `src/lib/<domäne>/`.
- Kein `feature/<a>/` importiert aus `feature/<b>/`.

`import/no-restricted-paths` in [eslint.config.mjs](eslint.config.mjs) bricht sonst den Build. **Die Regel nicht aufweichen, um einen Import durchzubekommen** — stattdessen den geteilten Code in die richtige Schicht verschieben:

| Was ist es?                                      | Wohin                  |
| ------------------------------------------------ | ---------------------- |
| Fachfrei, kein Datenmodell                       | `components/ui/`       |
| Zeigt ein Fachobjekt an, keine Mutation          | `components/entities/` |
| Ganzer Use Case, von mehreren Features gebraucht | `components/widgets/`  |
| Geschäftsregel, Query, Format, Label eines Enums | `src/lib/<domäne>/`    |

## Wo Vokabular leicht verwechselt wird

- **„Domain"** heißt hier DDD-Domain-Layer = `src/lib/<domäne>/`. **Nicht** `components/`.
- `components/entities/` ist die _Anzeige_-Schicht für Fachobjekte (Begriff aus Feature-Sliced Design). Früher hieß der Ordner `components/domain/` — das war irreführend und ist bewusst umbenannt.
- Deutsche **Labels** für Enums (`SHIFT_TYPE_LABELS`, …) gehören nach `src/lib/` (Fachvokabular). Wie ein Zustand **aussieht** (Farbe/Tone) gehört nach `components/entities/`.

## Vor dem Wiedererfinden: diese Bausteine existieren

Bevor du pending/error-State, einen Dialog oder eine Label-Zeile neu schreibst — das gibt es schon:

| Baustein                                                                                                                                                                                                                             | Statt                                                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `useAction()` (`ui/use-action.ts`)                                                                                                                                                                                                   | eigenem `isSubmitting`/`setError`/`router.refresh()`                                                                                  |
| `<ActionButton action={fn.bind(null, id)}>`                                                                                                                                                                                          | eigenem `Delete…Button`-Wrapper                                                                                                       |
| `<ActionDialog>` (+ `<ActionDialogOpenOverride>`, um einen als Slot übergebenen Dialog aus einem Menü zu öffnen)                                                                                                                     | eigenem Dialog-Skelett mit open-State und Error-Slot                                                                                  |
| `<TextField>` / `<TextAreaField>` / `<Field>`                                                                                                                                                                                        | `<div className="flex flex-col gap-1.5"><Label/><Input/></div>`                                                                       |
| `useIsMobile()` / `useMediaQuery(query)` (`ui/use-media-query.ts`)                                                                                                                                                                   | eigenem `window.matchMedia`-Listener oder doppelt gerenderter Mobile-/Desktop-Variante                                                |
| `useFocusMode()` (`ui/use-focus-mode.ts`) + Tailwind-Variante `focus-mode:`                                                                                                                                                          | Import aus `layout/` in `feature/`, um Header/Bottom-Nav für eine Seite auszublenden (#587)                                           |
| `<CodeScanner onDetected={…}>`                                                                                                                                                                                                       | eigener Kamera-/Scanner-Logik                                                                                                         |
| `<CopyButton value label icon>` (`ui/copy-button.tsx`)                                                                                                                                                                               | eigenem `navigator.clipboard.writeText`-Aufruf pro Feature                                                                            |
| `<Card>` + `CardHeader`/`CardTitle`/`CardAction` (`ui/card.tsx`), `cardVariants()` für Nicht-`div`-Hüllen                                                                                                                            | `bg-card rounded-lg border p-5` + `<h2 className="font-serif text-lg …">` von Hand                                                    |
| `CARD_HOVER_CLASS` + `<CardClickAffordance />` (`ui/card-click-affordance.tsx`, #876; bei `size="flush"` zusätzlich `<ClippedCardBody>`)                                                                                             | klickbarer Karte, die ihre Klickbarkeit nur per Hover zeigt                                                                           |
| `<PageTitle size>` (`ui/page-title.tsx`), `<StatValue>` (`ui/stat-tile.tsx`)                                                                                                                                                         | `<h1 className="font-serif text-3xl …">` bzw. `text-3xl`-Kennzahl ohne Mobile-Grenze (#581)                                           |
| `<NativeSelect>` (`ui/native-select.tsx`)                                                                                                                                                                                            | `<select className="border-input bg-background h-8 …">` pro Feature                                                                   |
| `<PasswordField id label>` / `<PasswordInput>` (`ui/password-input.tsx`, #633)                                                                                                                                                       | `<Input type="password">` ohne Augen-Button (Tap = dauerhaft, Longpress = solange gedrückt)                                           |
| `<IdCombobox options={[{ id, label }]}>` (`ui/id-combobox.tsx`)                                                                                                                                                                      | eigener Combobox-Verdrahtung oder `<select>` mit allen Einträgen                                                                      |
| `<GameActionsMenu copyIds={…}>` / `loadCopyActionData()` (`lib/ludothek/copy-action-data.ts`), Regel + Texte in `copy-actions.ts` (#849)                                                                                             | Exemplar-Daten oder Aktionsrechte pro Seite selbst zusammenbauen                                                                      |
| `requireNoOpenDispute(tx, gameCopyId)` (`lib/ludothek/holding-disputes.ts`, #856)                                                                                                                                                    | Buchung eines Exemplars ohne Prüfung auf „ungeklärt“ (alles über `closeAndOpen` prüft es schon)                                       |
| `<Explained text>` (`ui/explained.tsx`, #853)                                                                                                                                                                                        | eigenem Tooltip-plus-Longpress an einem Button                                                                                        |
| `<HandoverModeChoice>` (`widgets/game-holding/handover-mode-choice.tsx`, #852)                                                                                                                                                       | eigenem Umschalter „Ausleihe oder Weitergabe“                                                                                         |
| `endHolding` / `confirmAndCount` / `countLoanOnce` (`lib/ludothek/holding-settlement.ts`, ADR-0019)                                                                                                                                  | `confirmedAt` von Hand setzen oder `recordLoan` direkt aufrufen                                                                       |
| `<HoldingTargetPicker targets onPick>` (`widgets/game-holding/holding-target-picker.tsx`)                                                                                                                                            | eigener „Ziel wählen oder scannen"-Kombination für Person/Einheit                                                                     |
| `<HistoryList items renderItem hint>` (`ui/history-list.tsx`), `<ColumnChart items caption>` (`ui/column-chart.tsx`), `<BarRow>` (`ui/bar-row.tsx`)                                                                                  | eigenem „5 zeigen + Alle anzeigen"-State bzw. einer Chart-Library für einfache Diagramme                                              |
| `formatDateTime/​Medium/​Plain/​TimeRange` (`lib/utils/format.ts`)                                                                                                                                                                   | eigener `new Intl.DateTimeFormat(…)`                                                                                                  |
| `findUpcomingEvents()` / `resolveSelectedEventId()` (`lib/events/upcoming.ts`)                                                                                                                                                       | eigener „kommende Events"-Query                                                                                                       |
| `<GameZustandPill>`, `<LfgStatusPill>`, `<MembershipStatePill>`, `<FleaMarketStatusPill>`                                                                                                                                            | eigener Label-/Tone-Map                                                                                                               |
| `useBlobUpload(pathPrefix, getToken)` (`lib/utils/use-blob-upload.ts`)                                                                                                                                                               | eigenem S3-Presigned-POST-Upload-State pro Formular                                                                                   |
| `getContactLinks(meeple)` (`lib/members/contact.ts`)                                                                                                                                                                                 | eigenem Mail-/Telegram-Link-Aufbau                                                                                                    |
| `requireEnv(name)` (`lib/utils/require-env.ts`)                                                                                                                                                                                      | `process.env.X!` mit unklarer Fehlermeldung bei fehlendem Wert                                                                        |
| `deleteBlobs(urls)` (`lib/utils/blob-delete.ts`)                                                                                                                                                                                     | eigenem S3-`DeleteObjects`-Aufruf pro Feature                                                                                         |
| `createBlobUploadToken({ pathname, contentType, … })` (`lib/utils/blob-upload-token.ts`)                                                                                                                                             | eigenem `createPresignedPost` im `get…UploadToken`-Server-Action                                                                      |
| `putBlob(pathname, body, contentType)` (`lib/utils/s3.ts`, liefert den Key)                                                                                                                                                          | eigenem `PutObjectCommand` für serverseitige Uploads                                                                                  |
| `toStoredBlobRef(url, prefix)` / `signedBlobUrl(key)` (`lib/utils/blob-access.ts`, #112)                                                                                                                                             | Upload-URL ungeprüft speichern bzw. private Dateien per dauerhafter URL ausliefern                                                    |
| `toResult(run)` / `actionErrorMessage(error)` (`lib/utils/action-result.ts`)                                                                                                                                                         | eigenem `catch (e) { return { error: (e as Error).message } }`                                                                        |
| `requireActionPermission(key)` u. a. (`lib/auth/action-guards.ts`, prüft Mitgliedsstatus)                                                                                                                                            | `requirePermission`/`hasPermission` als Action-Guard                                                                                  |
| `revalidateMemberProfile({ memberId } \| { meepleId })` (`lib/members/revalidate-profile.ts`)                                                                                                                                        | Slug laden + `revalidatePath('/profil/…')` pro Action                                                                                 |
| `walkUnitChain` / `unitChainLabel` / `findUnitAncestor` (`lib/ludothek/unit-chain.ts`)                                                                                                                                               | eigener `parentUnitId`-Aufstieg mit Tiefenlimit                                                                                       |
| `CONTENT_TYPE_LABELS` (`lib/content/content-types.ts`), `BOARD_GAME_KIND_LABELS` (`lib/ludothek/board-game-kind.ts`), `TAG_TYPE_PLURAL_LABELS` (`taxonomy/tags-read.ts`)                                                             | lokale Label-Maps in Komponenten                                                                                                      |
| `escapeHtml` (`lib/utils/escape-html.ts`), `siteUrl()` (`lib/utils/site-url.ts`), `requireCronAuth(request)` (`lib/utils/cron-auth.ts`)                                                                                              | eigenem Escape, `process.env.PUBLIC_SITE_URL ?? ""`, `CRON_SECRET`-Prüfung                                                            |
| `buildShortIdUrl` / `parseShortId` / `resolveShortId` (`lib/short-id/`)                                                                                                                                                              | eigenem QR-URL-Aufbau oder Code-/Slug-Parsing                                                                                         |
| `parseEuroToCents` / `formatValueCents` / `parseAcquiredOn` (`lib/ludothek/game-copy-acquisition.ts`)                                                                                                                                | eigenem Euro-/Datums-Parsing für Exemplar-Wert und „Erhalten am“ (#615)                                                               |
| `eanWhere(ean)` / `assertEansAvailable` / `replaceBoardGameEans` (`lib/ludothek/board-game-eans.ts`, #668); EAN-Quellen nur über `searchEanForBoardGame()` (Spielemeta → UPCitemdb); `findFreeEans()` für unbeaufsichtigte Übernahme | `BoardGame.ean`-Zugriff (existiert nicht mehr), eigenem EAN-Duplikat-Check, direktem Aufruf von `searchEanByName`/`searchGamesByName` |
| `extractPostImageIds` / `postImageUrl` / `canViewPostImage` (`lib/content/post-images.ts`), `syncPostImages` (`post-images-sync.ts`), `getBlob(key)` (`lib/utils/s3.ts`) (#671)                                                      | eigenem Parsen von Beitragsbild-Verweisen, Bild-Cleanup beim Speichern/Löschen oder `GetObjectCommand`                                |
| `memberFullName(member)` (`lib/members/member-display-name.ts`)                                                                                                                                                                      | `[firstName, lastName].filter(Boolean).join(" ")`                                                                                     |
| `helperKey` / `isGuest` / `helperDisplayName` / `helperRefData` (`lib/events/helper-identity.ts`, #698)                                                                                                                              | eigenem `meepleId ?? guestId`-Fallback oder „(Gast)"-Suffix pro Ansicht                                                               |
| `issueEventLoan` / `returnEventLoan` / `resolveEventLoanCode` (`lib/events/event-loans*.ts`)                                                                                                                                         | eigener Event-Leihen-Buchung oder Code-Auflösung (Inventarnr., `pinv-<Nr>`, EAN)                                                      |
| `classifyLoanDuration` / `averageReturnDurationMs` (`lib/events/event-loan-stats.ts`)                                                                                                                                                | eigener 3-Minuten-Regel oder Vorhersage-Rechnung                                                                                      |
| `useEventLoanIssue` / `useEventLoanReturn` + `EventLoanConflictDialog` / `EventLoanCandidatePicker` (`widgets/event-loan/`)                                                                                                          | eigenem Herausgeben-/Zurücknehmen-Ablauf samt Konfliktdialog                                                                          |
| `formatPrivateInventoryNumber` / `parsePrivateInventoryNumber` (`lib/ludothek/private-inventory-number.ts`)                                                                                                                          | eigenem `pinv-`-Format/-Parsing                                                                                                       |
| `ensureEventUnit` / `syncEventUnit` (`lib/ludothek/event-unit-lifecycle.ts`), `cleanupEventUnit` (`event-unit-cleanup.ts`, #757)                                                                                                     | Event-Einheit per Code suchen/anlegen oder von Hand aufräumen/löschen                                                                 |
| `<CompareRowsPanel rows>` (`ui/compare-rows-panel.tsx`), `<MergeBoardGameDialog>` (`widgets/board-game/merge-board-game-dialog.tsx`, #892)                                                                                           | eigener Feld-für-Feld-Abgleich-UI bzw. eigenem Zusammenführen-Dialog                                                                  |
| `previewBoardGameMerge` / `mergeBoardGames` (`lib/ludothek/board-game-merge.ts`, #891)                                                                                                                                               | eigenem Umhängen von Titel-Verweisen oder Löschen einer Dublette                                                                      |
| `revealMemberIban` / `revealPendingMemberIban` (`lib/members/iban-reveal-actions.ts`)                                                                                                                                                | eigener IBAN-Reveal-Wrapper pro Feature                                                                                               |

Server Actions an Client-Komponenten aus einer Server-Komponente heraus: `action={deletePost.bind(null, id)}` — eine normale Closure ist nicht serialisierbar.

## Dateigrößen

- **Max. 400 Zeilen** pro Datei (ESLint `max-lines`, Blank Lines und Kommentare zählen nicht). Wird es mehr: entlang der Fachlichkeit teilen, nicht mechanisch abschneiden. Vorbild: `lib/ludothek/holdings.ts` (Schreibseite) + `holdings-lookup.ts` (Leseseite).
- **Unter 100 Zeilen nur, wenn die Datei mehrfach importiert wird.** Einmalig genutzte Kleinkomponenten gehören in ihren Aufrufer. Nicht automatisiert geprüft — im Review mitdenken.
  Legitime Ausnahmen: Route-Einstiege (`feature/*/*-view.tsx`, je einmal von `app/*/page.tsx`), technisch nötige `"use client"`-Grenzen (z. B. `theme-provider.tsx`), `layout/*`-Rahmenbausteine, `ui/`-Primitives.

## DRY

Ab der **zweiten** Kopie extrahieren, nicht auf Vorrat abstrahieren. `pnpm run dup` (jscpd) zeigt Duplikate; Zielzustand ist 0 Klone.

## Vor dem Push

`pnpm run verify` (= format:check + typecheck + lint + test) — läuft auch als `pre-push`-Hook und in der CI. `next build` und Test-Coverage laufen bewusst nur in der CI, nicht im Hook.
`pnpm run test` schließt `*.live.test.ts` aus (echte Fremd-APIs); die laufen nur via `pnpm run test:live`.

**Coverage-Scope (`vitest.config.ts`):** nur `src/lib/**` und `src/components/**/*actions.ts` — die Geschäftsregeln und Server Actions. UI-Komponenten und Routen sind bewusst ausgenommen, das ist eine Scope-Entscheidung, keine Lücke. Schwellenwert 80 % (Statements/Branches/Functions/Lines), abgeleitet aus der gemessenen Baseline (siehe Issue #38; mit dem erweiterten Glob aus #523: 90,0 / 86,6 / 91,3 / 91,0 %), nicht geraten.

Wenn du die Struktur änderst (Schicht, Ordner, geteilter Baustein), **docs/project-structure.md mit anpassen** — sonst driftet die Doku.

## Branch-Schutz & Release

- `develop` ist per Ruleset geschützt (`.github/ruleset-protect-develop.json`). Direkte Pushes sind blockiert. Workflow: **Feature-Branch → PR → grüne CI (`verify`) → Merge.** Es gibt **keine Merge Queue** (bewusst abgeschaltet: bei einer Person und gestapelten PRs nur Overhead und doppelter Verify). Merge-Methode: regulärer Merge-Commit, **kein Squash**. Self-Merge erlaubt (Ein-Personen-Projekt).
- CI (`ci.yml`) läuft auf `pull_request` (jede Base) und `push` auf `develop`. Der Push-Lauf liefert den `verify`-Check am develop-Commit, den `release.yml` voraussetzt — ohne ihn schlägt ein Release fehl. Bei reinen Änderungen an `.claude/`, `docs/`, `.github/`, `.husky/` oder `*.md` bleibt `verify` grün, überspringt aber Typecheck/Lint/Tests/Build. `pnpm audit` und `dup` laufen nachts (`nightly.yml`).
- `release` wird **nicht geprüft**, nur deployt: `release.yml` (manuell, Input `bump`) fast-forwardet einen grünen `develop`-Commit nach `release`, setzt den Tag `vX.Y.Z` und legt ein GitHub Release an. Der Push startet Docker-Build + Production-Deploy. Kein Release-PR, kein Sync-PR. Direkte Pushes auf `release` sind per Ruleset blockiert (Bypass: nur Admin-Token des Workflows).
- **Gestapelte PRs (große Aufgabe → mehrere PRs):** Standard ist das native GitHub-Feature `gh stack` (CLI-Extension `github/gh-stack`, Public Preview seit 2026-07-30). Beim Erstellen von PRs gilt:
  - Stack bauen mit `gh stack init --base develop <b1> <b2> …` (bzw. `gh stack add`), einreichen mit `gh stack submit --auto --open`. Jeder PR zielt auf den Branch darunter, der unterste auf `develop`. Nicht von Hand mit `gh pr create --base <vorgänger>` stapeln, sonst fehlt der Stack auf GitHub.
  - PRs nummerieren und die Reihenfolge in die Beschreibung schreiben („PR n von N“). Jeder PR muss einzeln reviewbar sein (kleiner, eigener Diff).
  - Gemergt wird der ganze Stack atomar mit `gh stack merge --yes --merge` (nicht Squash, nicht PR für PR einzeln auf `develop` umhängen). Voraussetzung: `verify` ist auf allen PRs grün, kein PR ist Draft.
  - **Bekannte Eigenheit (getestet):** Der Stack-Merge erzeugt auf `develop` **einen** Merge-Commit („Merge pull request #<oberster>“) mit allen Einzel-Commits darunter, keinen Merge-Commit pro PR. Die PRs bleiben einzeln als „Merged“ mit eigenem Diff sichtbar. Deshalb Commits pro PR sauber und aussagekräftig halten.
  - Reviews laufen vor dem Merge pro PR; erst nach Freigabe `gh stack merge`. Kein Auto-Merge für Stacks verwenden (Stand unklar).
  - Ein einzelner, nicht gestapelter PR wird normal per `gh pr merge --merge` gemergt.
- Tests: `.test.ts` laufen in Node, `.test.tsx` in jsdom (`vitest.config.ts`, zwei Projekte). Braucht ein `.test.ts` DOM-APIs, in die erste Zeile `// @vitest-environment jsdom`.

## Lizenz-Audit

`pnpm run licenses` (= `pnpm licenses list --prod`) für den Production-Dependency-Baum. **`license-checker` ist bei pnpm unbrauchbar** — es erfasst nur einen Bruchteil der tatsächlichen Pakete (im Audit vom 2026-08-03: 21 von 734) und übersieht dabei die kritischen Funde (AGPL-Pakete). Immer `pnpm licenses`, nie `license-checker`, in diesem Repo.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
