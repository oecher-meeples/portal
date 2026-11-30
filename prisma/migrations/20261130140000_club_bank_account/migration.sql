-- #784: Vereins-Bankverbindung (öffentlich, für Überweisungs-Spenden)
ALTER TABLE "site_settings"
  ADD COLUMN "bankAccountHolder" TEXT,
  ADD COLUMN "bankIban" TEXT,
  ADD COLUMN "bankBic" TEXT;

-- #784: neue Permission bank:write, dem Kassenwart zugewiesen
INSERT INTO "permissions" ("id", "key", "description")
VALUES (gen_random_uuid()::text, 'bank:write', 'Vereins-Bankverbindung für die Spendenseite pflegen (#784)')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "roles" r
JOIN "permissions" p ON p."key" = 'bank:write'
WHERE r."name" = 'Kassenwart'
ON CONFLICT DO NOTHING;
