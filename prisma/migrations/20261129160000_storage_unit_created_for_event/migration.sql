ALTER TABLE "storage_units" ADD COLUMN "createdForEventId" TEXT;

CREATE INDEX "storage_units_createdForEventId_idx" ON "storage_units"("createdForEventId");

ALTER TABLE "storage_units" ADD CONSTRAINT "storage_units_createdForEventId_fkey" FOREIGN KEY ("createdForEventId") REFERENCES "events"("id") ON DELETE SET NULL ON UPDATE CASCADE;
