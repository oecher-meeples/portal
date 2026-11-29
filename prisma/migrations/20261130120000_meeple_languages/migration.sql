-- #717: Sprachen, die Meeple sprechen.
CREATE TABLE "languages" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "languages_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "languages_name_key" ON "languages"("name");

CREATE TABLE "meeple_languages" (
    "meepleId" TEXT NOT NULL,
    "languageId" TEXT NOT NULL,

    CONSTRAINT "meeple_languages_pkey" PRIMARY KEY ("meepleId","languageId")
);

ALTER TABLE "meeple_languages" ADD CONSTRAINT "meeple_languages_meepleId_fkey" FOREIGN KEY ("meepleId") REFERENCES "meeples"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "meeple_languages" ADD CONSTRAINT "meeple_languages_languageId_fkey" FOREIGN KEY ("languageId") REFERENCES "languages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Startauswahl.
INSERT INTO "languages" ("id", "name") VALUES
  (gen_random_uuid()::text, 'Deutsch'),
  (gen_random_uuid()::text, 'Englisch'),
  (gen_random_uuid()::text, 'Französisch'),
  (gen_random_uuid()::text, 'Niederländisch'),
  (gen_random_uuid()::text, 'Spanisch');
