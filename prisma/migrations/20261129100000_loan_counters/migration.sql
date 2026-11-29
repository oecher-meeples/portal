-- AlterTable
ALTER TABLE "board_games" ADD COLUMN "loanCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "lastLoanedAt" TIMESTAMP(3),
ADD COLUMN "loansByWeekday" INTEGER[] DEFAULT ARRAY[0, 0, 0, 0, 0, 0, 0]::INTEGER[];

-- AlterTable
ALTER TABLE "members" ADD COLUMN "loanCount" INTEGER NOT NULL DEFAULT 0;

-- Backfill (#602) — Zählregel = isLoanHolding: LOAN/HANDOVER mit Vereinsmitglied.
-- Wochentag in Europe/Berlin (identisch zur Laufzeit-Logik in loan-counters.ts).
UPDATE "board_games" bg SET
  "loanCount" = agg.cnt,
  "lastLoanedAt" = agg.last_at
FROM (
  SELECT gc."boardGameId" AS bg_id, count(*)::int AS cnt, max(h."startedAt") AS last_at
  FROM "game_holdings" h
  JOIN "game_copies" gc ON gc.id = h."gameCopyId"
  WHERE h.origin IN ('LOAN', 'HANDOVER') AND h."vereinsmitgliedId" IS NOT NULL
  GROUP BY gc."boardGameId"
) agg
WHERE bg.id = agg.bg_id;

UPDATE "board_games" bg SET "loansByWeekday" = ARRAY(
  SELECT COALESCE(w.cnt, 0)
  FROM generate_series(0, 6) AS d
  LEFT JOIN (
    SELECT EXTRACT(DOW FROM (h."startedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Berlin')::int AS dow, count(*)::int AS cnt
    FROM "game_holdings" h
    JOIN "game_copies" gc ON gc.id = h."gameCopyId"
    WHERE gc."boardGameId" = bg.id
      AND h.origin IN ('LOAN', 'HANDOVER') AND h."vereinsmitgliedId" IS NOT NULL
    GROUP BY 1
  ) w ON w.dow = d
  ORDER BY d
);

UPDATE "members" m SET "loanCount" = agg.cnt
FROM (
  SELECT h."vereinsmitgliedId" AS member_id, count(*)::int AS cnt
  FROM "game_holdings" h
  WHERE h.origin IN ('LOAN', 'HANDOVER') AND h."vereinsmitgliedId" IS NOT NULL
  GROUP BY h."vereinsmitgliedId"
) agg
WHERE m.id = agg.member_id;
