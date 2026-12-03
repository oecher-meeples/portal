-- AlterTable
ALTER TABLE "private_game_collection_entries" ADD COLUMN     "privateInventoryNumber" SERIAL NOT NULL;

-- AlterTable
ALTER TABLE "storage_units" ADD COLUMN     "eventId" TEXT;

-- CreateTable
CREATE TABLE "event_loans" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "boardGameId" TEXT NOT NULL,
    "gameCopyId" TEXT,
    "privateEntryId" TEXT,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "returnedAt" TIMESTAMP(3),
    "issuedByMeepleId" TEXT NOT NULL,
    "returnedByMeepleId" TEXT,

    CONSTRAINT "event_loans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "event_loans_eventId_returnedAt_idx" ON "event_loans"("eventId", "returnedAt");

-- CreateIndex
CREATE INDEX "event_loans_boardGameId_idx" ON "event_loans"("boardGameId");

-- CreateIndex
CREATE INDEX "event_loans_gameCopyId_idx" ON "event_loans"("gameCopyId");

-- CreateIndex
CREATE INDEX "event_loans_privateEntryId_idx" ON "event_loans"("privateEntryId");

-- CreateIndex
CREATE UNIQUE INDEX "private_game_collection_entries_privateInventoryNumber_key" ON "private_game_collection_entries"("privateInventoryNumber");

-- CreateIndex
CREATE UNIQUE INDEX "storage_units_eventId_key" ON "storage_units"("eventId");

-- AddForeignKey
ALTER TABLE "storage_units" ADD CONSTRAINT "storage_units_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_loans" ADD CONSTRAINT "event_loans_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_loans" ADD CONSTRAINT "event_loans_boardGameId_fkey" FOREIGN KEY ("boardGameId") REFERENCES "board_games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_loans" ADD CONSTRAINT "event_loans_gameCopyId_fkey" FOREIGN KEY ("gameCopyId") REFERENCES "game_copies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_loans" ADD CONSTRAINT "event_loans_privateEntryId_fkey" FOREIGN KEY ("privateEntryId") REFERENCES "private_game_collection_entries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_loans" ADD CONSTRAINT "event_loans_issuedByMeepleId_fkey" FOREIGN KEY ("issuedByMeepleId") REFERENCES "meeples"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_loans" ADD CONSTRAINT "event_loans_returnedByMeepleId_fkey" FOREIGN KEY ("returnedByMeepleId") REFERENCES "meeples"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- #721: genau ein Ziel je Ausleihe (SetNull beim Löschen eines Privateintrags erlaubt 0)
ALTER TABLE "event_loans"
  ADD CONSTRAINT "event_loans_single_target_check"
  CHECK (num_nonnulls("gameCopyId", "privateEntryId") <= 1);

-- #721: höchstens eine offene Ausleihe je Exemplar
CREATE UNIQUE INDEX "event_loans_open_gameCopyId_key"
  ON "event_loans"("gameCopyId") WHERE "returnedAt" IS NULL AND "gameCopyId" IS NOT NULL;
CREATE UNIQUE INDEX "event_loans_open_privateEntryId_key"
  ON "event_loans"("privateEntryId") WHERE "returnedAt" IS NULL AND "privateEntryId" IS NOT NULL;

-- #718 Backfill: bestehende Event-Einheiten per Code mit dem Event verknüpfen
UPDATE "storage_units" su
SET "eventId" = e."id"
FROM "events" e
WHERE su."kind" = 'EVENT' AND su."code" = 'OM-EVENT-' || e."slug" AND su."eventId" IS NULL;

-- #718 Backfill: Nicht-Entwurf-Events ohne Einheit, die noch nicht beendet sind
INSERT INTO "storage_units" ("id", "code", "kind", "label", "eventId", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, 'OM-EVENT-' || e."slug", 'EVENT', e."title", e."id", now(), now()
FROM "events" e
WHERE e."visibility" <> 'DRAFT'
  AND (e."endsAt" IS NULL OR e."endsAt" >= now())
  AND NOT EXISTS (SELECT 1 FROM "storage_units" su WHERE su."eventId" = e."id")
  AND NOT EXISTS (SELECT 1 FROM "storage_units" su WHERE su."code" = 'OM-EVENT-' || e."slug");
