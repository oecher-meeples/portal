-- #840: Key event:operate nachziehen (fehlte als Migration), Vergabe an Meeple und sysadmin
INSERT INTO "permissions" ("id", "key", "description")
VALUES (gen_random_uuid()::text, 'event:operate', 'Event-Betrieb: Spiele herausgeben und zurücknehmen, solange ein Event mit Vereinsspielen läuft (#840) — für die Rolle Meeple gedacht')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "role_permissions" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "roles" r
JOIN "permissions" p ON p."key" = 'event:operate'
WHERE r."name" IN ('Meeple', 'sysadmin')
ON CONFLICT DO NOTHING;
