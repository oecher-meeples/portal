-- ADR-0019 / #852: Ausleihen zählen erst mit der Bestätigung.
ALTER TABLE "game_holdings" ADD COLUMN "loanCountedAt" TIMESTAMP(3);

-- Bestehende Ausleihen wurden bereits beim Anlegen gezählt: nie erneut zählen.
UPDATE "game_holdings"
SET "loanCountedAt" = "startedAt"
WHERE "vereinsmitgliedId" IS NOT NULL AND "origin" IN ('LOAN', 'HANDOVER');

-- Selbst angenommene, offene Rückgaben gelten als bestätigt (#852).
UPDATE "game_holdings" h
SET "confirmedAt" = CURRENT_TIMESTAMP
FROM "members" m
WHERE h."vereinsmitgliedId" = m."id"
  AND h."recordedByMeepleId" = m."meepleId"
  AND h."origin" = 'RETURN'
  AND h."endedAt" IS NULL
  AND h."confirmedAt" IS NULL;
