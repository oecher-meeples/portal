# Vorprüfung Milestone „Stabilisierung“ — 2026-12-10

Stand: `develop` @ `341d912f`. Basis: Audit 2026-11-17 (offene Findings) plus gezielte Stichproben, kein Voll-Audit.

## Neue Punkte (noch ohne Issue)

| # | Fund | Aufwand |
| - | ---- | ------- |
| 1 | Nightly rot (letzter Erfolg 2026-11-30): `pnpm audit` meldet 3 Advisories (1 critical, 2 high) für `cross-env > cross-spawn` (< 7.1.1) | S |
| 2 | `translateBggGameData` (`src/lib/ludothek/board-games-bgg-import.ts:51`) ist exportierte Server Action ohne Auth, übersetzt beliebigen Text. Wird auch ohne Session genutzt (`private-collection-import.ts`) → in Datei ohne `"use server"` verschieben | S |
| 3 | `verifyLinkedEventOrUnpublish` (`src/components/feature/news/actions.ts:82`) ohne Auth: löst ICS-Abrufe und DB-Writes aus (Audit 11-17, Finding 23) | S |
| 4 | Tags werden beim Speichern über nicht eindeutigen `displayName` aufgelöst (`taxonomy/tags.ts:84`) → stiller Tag-Verlust (Finding 22) | S |
| 5 | `unit-label-sheet.tsx:124`: unvollständige Effect-Deps → QR-Codes können veralten | S |
| 6 | Stille `.catch(() => {})`: `swap-inventory-number-dialog.tsx`, `included-expansions-section.tsx`, `edition-select.tsx` (letzteres Teil von #1023) | S |
| 7 | `legal/pdf-extract.ts:10` ohne Timeout; `instagram/oauth-state.ts:6` fällt auf leeres Secret zurück | S |
| 8 | 14 Importzyklen (`madge`), nicht einzeln auf Laufzeitwirkung geprüft; kein CI-Check | M |
| 9 | Keine End-to-End-Tests (kein Playwright/Cypress) | M–L |

## Ohne Befund

- jscpd: 0 Klone.
- Coverage: Statements 91,5 %, Branches 88,1 %, Functions 91,8 %, Lines 92,4 %.
- Server Actions mit Mutationen: Stichproben der per Skript markierten Kandidaten sind in der Lib-Funktion geschützt (Ausnahmen: 2, 3; harmlose Lese-Actions `getSuggestedInventoryNumber`, `findExpansionAssignmentOptions`).
