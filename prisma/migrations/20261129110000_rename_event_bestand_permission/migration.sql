-- #719: events:bestand → event:games, neuer Key event:stats
UPDATE "permissions"
SET "key" = 'event:games',
    "description" = 'Event-Betrieb: Spiele an Gäste herausgeben und zurücknehmen (#719)'
WHERE "key" = 'events:bestand';

INSERT INTO "permissions" ("id", "key", "description")
VALUES (gen_random_uuid()::text, 'event:stats', 'Event-Betrieb: Info und Auswertung einsehen (#719)')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "roles" r
JOIN "permissions" p ON p."key" = 'event:stats'
WHERE r."name" IN ('Vorstand', 'Spielewart')
ON CONFLICT DO NOTHING;
