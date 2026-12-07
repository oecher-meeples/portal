-- #1113: Einheit sperren, „Kann Spiele aufnehmen“.
ALTER TABLE "storage_units" ADD COLUMN "locked" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "storage_units" ADD COLUMN "acceptsGames" BOOLEAN NOT NULL DEFAULT true;
