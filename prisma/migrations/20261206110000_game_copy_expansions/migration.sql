-- #1068: In der Schachtel eines Basisspiel-Exemplars enthaltene Erweiterungen.
CREATE TABLE "game_copy_expansions" (
    "gameCopyId" TEXT NOT NULL,
    "boardGameId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_copy_expansions_pkey" PRIMARY KEY ("gameCopyId","boardGameId")
);

CREATE INDEX "game_copy_expansions_boardGameId_idx" ON "game_copy_expansions"("boardGameId");

ALTER TABLE "game_copy_expansions" ADD CONSTRAINT "game_copy_expansions_gameCopyId_fkey" FOREIGN KEY ("gameCopyId") REFERENCES "game_copies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "game_copy_expansions" ADD CONSTRAINT "game_copy_expansions_boardGameId_fkey" FOREIGN KEY ("boardGameId") REFERENCES "board_games"("id") ON DELETE CASCADE ON UPDATE CASCADE;
