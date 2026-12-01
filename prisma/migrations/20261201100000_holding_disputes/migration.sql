-- #856: Klärungsfälle abgelehnter Buchungen.
CREATE TYPE "GameDisputeResolution" AS ENUM ('ASSIGNED', 'STORED', 'DEINVENTARISED');

CREATE TABLE "game_holding_disputes" (
    "id" TEXT NOT NULL,
    "holdingId" TEXT NOT NULL,
    "gameCopyId" TEXT NOT NULL,
    "rejectedByMeepleId" TEXT NOT NULL,
    "rejectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "resolvedByMeepleId" TEXT,
    "resolution" "GameDisputeResolution",
    "resolutionNote" TEXT,

    CONSTRAINT "game_holding_disputes_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "game_holding_disputes_holdingId_key" ON "game_holding_disputes"("holdingId");
CREATE INDEX "game_holding_disputes_gameCopyId_resolvedAt_idx" ON "game_holding_disputes"("gameCopyId", "resolvedAt");

ALTER TABLE "game_holding_disputes" ADD CONSTRAINT "game_holding_disputes_holdingId_fkey" FOREIGN KEY ("holdingId") REFERENCES "game_holdings"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "game_holding_disputes" ADD CONSTRAINT "game_holding_disputes_gameCopyId_fkey" FOREIGN KEY ("gameCopyId") REFERENCES "game_copies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "game_holding_disputes" ADD CONSTRAINT "game_holding_disputes_rejectedByMeepleId_fkey" FOREIGN KEY ("rejectedByMeepleId") REFERENCES "meeples"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "game_holding_disputes" ADD CONSTRAINT "game_holding_disputes_resolvedByMeepleId_fkey" FOREIGN KEY ("resolvedByMeepleId") REFERENCES "meeples"("id") ON DELETE SET NULL ON UPDATE CASCADE;
