-- #740: neuer Key event:explainer (Erklärbär-Anwesenheit), Vergabe über Helferrolle oder Rolle
INSERT INTO "permissions" ("id", "key", "description")
VALUES (gen_random_uuid()::text, 'event:explainer', 'Event-Betrieb: sich als Erklärbär zum laufenden Event an- und abmelden (#740)')
ON CONFLICT ("key") DO NOTHING;
