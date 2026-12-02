-- #796: Audit-Spur der Notfall-Löschungen von Spieletiteln und Exemplaren.
CREATE TYPE "GameDeletionKind" AS ENUM ('COPY', 'TITLE');

CREATE TABLE "game_deletion_logs" (
    "id" TEXT NOT NULL,
    "deletedByMeepleId" TEXT,
    "deletedByName" TEXT NOT NULL,
    "kind" "GameDeletionKind" NOT NULL,
    "title" TEXT NOT NULL,
    "inventoryNumber" INTEGER,
    "copiesCount" INTEGER NOT NULL DEFAULT 0,
    "holdingsCount" INTEGER NOT NULL DEFAULT 0,
    "checksCount" INTEGER NOT NULL DEFAULT 0,
    "eventLoansCount" INTEGER NOT NULL DEFAULT 0,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_deletion_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "game_deletion_logs_at_idx" ON "game_deletion_logs"("at");

ALTER TABLE "game_deletion_logs" ADD CONSTRAINT "game_deletion_logs_deletedByMeepleId_fkey" FOREIGN KEY ("deletedByMeepleId") REFERENCES "meeples"("id") ON DELETE SET NULL ON UPDATE CASCADE;
