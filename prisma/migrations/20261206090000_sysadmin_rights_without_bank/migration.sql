-- #1066: Systemadmin erhält alle Rechte außer den Bankrechten; Vergaben von
-- Bankrechten werden protokolliert.

-- Keys, die auf migrierten Datenbanken fehlen oder nie vergeben wurden. Den
-- vollständigen Katalog gleicht zusätzlich der Containerstart ab.
INSERT INTO "permissions" ("id", "key", "description")
VALUES
  (gen_random_uuid()::text, 'event:stats', 'Event-Betrieb: Info und Auswertung einsehen (#719)'),
  (gen_random_uuid()::text, 'event:explainer', 'Event-Betrieb: sich als Erklärbär zum laufenden Event an- und abmelden (#740)')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r."name" = 'sysadmin'
  AND p."key" NOT IN ('bank:read', 'bank:write')
ON CONFLICT DO NOTHING;

DELETE FROM "role_permissions" rp
USING "roles" r, "permissions" p
WHERE rp."roleId" = r."id"
  AND rp."permissionId" = p."id"
  AND r."name" = 'sysadmin'
  AND p."key" IN ('bank:read', 'bank:write');

UPDATE "roles" SET "description" = 'Vollzugriff außer Bankdaten' WHERE "name" = 'sysadmin';

CREATE TABLE "bank_permission_grant_logs" (
    "id" TEXT NOT NULL,
    "grantedByMeepleId" TEXT,
    "grantedByName" TEXT NOT NULL,
    "targetMeepleId" TEXT,
    "targetName" TEXT,
    "roleName" TEXT NOT NULL,
    "permissionKeys" TEXT[],
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bank_permission_grant_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "bank_permission_grant_logs_at_idx" ON "bank_permission_grant_logs"("at");

ALTER TABLE "bank_permission_grant_logs" ADD CONSTRAINT "bank_permission_grant_logs_grantedByMeepleId_fkey" FOREIGN KEY ("grantedByMeepleId") REFERENCES "meeples"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "bank_permission_grant_logs" ADD CONSTRAINT "bank_permission_grant_logs_targetMeepleId_fkey" FOREIGN KEY ("targetMeepleId") REFERENCES "meeples"("id") ON DELETE SET NULL ON UPDATE CASCADE;
