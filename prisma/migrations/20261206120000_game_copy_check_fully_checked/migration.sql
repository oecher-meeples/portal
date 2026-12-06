-- #1075: Nur eine „vollständig geprüft“-Kontrolle setzt „zuletzt geprüft“ zurück.
ALTER TABLE "game_copy_checks" ADD COLUMN "fullyChecked" BOOLEAN NOT NULL DEFAULT false;

-- Bestand: Ergebnis „Vollständig“ gilt als vollständig geprüft, Mangelmeldungen nicht.
UPDATE "game_copy_checks" SET "fullyChecked" = true WHERE "result" = 'COMPLETE';
