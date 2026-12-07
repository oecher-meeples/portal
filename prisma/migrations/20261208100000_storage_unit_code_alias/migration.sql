-- #1120: einheitliches Präfix OM-E- für alle Einheiten, alte Codes als Alias.

CREATE TABLE "storage_unit_code_aliases" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "storageUnitId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "storage_unit_code_aliases_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "storage_unit_code_aliases_code_key" ON "storage_unit_code_aliases"("code");
CREATE INDEX "storage_unit_code_aliases_storageUnitId_idx" ON "storage_unit_code_aliases"("storageUnitId");

ALTER TABLE "storage_unit_code_aliases" ADD CONSTRAINT "storage_unit_code_aliases_storageUnitId_fkey" FOREIGN KEY ("storageUnitId") REFERENCES "storage_units"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Alter Code jeder Einheit (auch EVENT und ausgemusterte) wird Alias.
INSERT INTO "storage_unit_code_aliases" ("id", "code", "storageUnitId")
SELECT 'alias_' || "id", "code", "id" FROM "storage_units"
WHERE "code" NOT LIKE 'OM-E-%';

-- Neue Codes: „Unsortiert“ (OM-BOX-0000) wird OM-E-0000, alle anderen
-- fortlaufend nach Anlagedatum ab OM-E-0001.
UPDATE "storage_units" SET "code" = 'OM-E-0000' WHERE "code" = 'OM-BOX-0000';

UPDATE "storage_units" AS u
SET "code" = 'OM-E-' || LPAD(n.rn::text, 4, '0')
FROM (
    SELECT "id", ROW_NUMBER() OVER (ORDER BY "createdAt", "id") AS rn
    FROM "storage_units"
    WHERE "code" NOT LIKE 'OM-E-%'
) AS n
WHERE u."id" = n."id";
