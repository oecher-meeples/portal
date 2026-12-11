-- #1144: leere Slugs aus dem aktuellen Titel nachziehen und neue verhindern.
-- Dieselbe Regel wie `slugify()` in src/lib/utils/slug.ts. Ohne leere Slugs
-- ändert die Migration keine Zeile.

CREATE FUNCTION pg_temp.slugify_1144(input text, fallback text) RETURNS text AS $$
  SELECT COALESCE(
    NULLIF(
      trim(BOTH '-' FROM
        regexp_replace(
          regexp_replace(
            regexp_replace(
              translate(
                replace(replace(replace(replace(replace(replace(
                  lower(COALESCE(input, '')),
                  'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss'), 'æ', 'ae'), 'œ', 'oe'),
                'àáâãåçèéêëìíîïñòóôõùúûýÿšžčćřůěďťňłøź',
                'aaaaaceeeeiiiinoooouuuyyszccruedtnloz'
              ),
              '[^a-z0-9[:space:]-]', '', 'g'
            ),
            '[[:space:]]+', '-', 'g'
          ),
          '-+', '-', 'g'
        )
      ),
      ''
    ),
    fallback
  )
$$ LANGUAGE sql;

-- `source` liefert (id, title) aller Zeilen mit leerem Slug, in der Reihenfolge,
-- in der die Suffixe vergeben werden.
CREATE FUNCTION pg_temp.backfill_slugs_1144(target text, source text, fallback text)
RETURNS void AS $$
DECLARE
  entry record;
  base text;
  candidate text;
  suffix integer;
  taken boolean;
BEGIN
  FOR entry IN EXECUTE source LOOP
    base := pg_temp.slugify_1144(entry.title, fallback);
    candidate := base;
    suffix := 2;
    LOOP
      EXECUTE format('SELECT EXISTS (SELECT 1 FROM %I WHERE slug = $1)', target)
        INTO taken USING candidate;
      EXIT WHEN NOT taken;
      candidate := base || '-' || suffix;
      suffix := suffix + 1;
    END LOOP;
    EXECUTE format('UPDATE %I SET slug = $1 WHERE id = $2', target)
      USING candidate, entry.id;
  END LOOP;
END
$$ LANGUAGE plpgsql;

SELECT pg_temp.backfill_slugs_1144(
  'board_games',
  'SELECT id, title FROM board_games WHERE slug = '''' ORDER BY "createdAt", id',
  'spiel'
);
SELECT pg_temp.backfill_slugs_1144(
  'game_copies',
  'SELECT c.id, g.title FROM game_copies c JOIN board_games g ON g.id = c."boardGameId" WHERE c.slug = '''' ORDER BY c."createdAt", c.id',
  'spiel'
);
SELECT pg_temp.backfill_slugs_1144(
  'events',
  'SELECT id, title FROM events WHERE slug = '''' ORDER BY "createdAt", id',
  'event'
);
SELECT pg_temp.backfill_slugs_1144(
  'members',
  'SELECT id, COALESCE(NULLIF(concat_ws('' '', "firstName", "lastName"), ''''), ''mitglied-'' || "memberNumber") AS title FROM members WHERE slug = '''' ORDER BY "createdAt", id',
  'mitglied'
);
SELECT pg_temp.backfill_slugs_1144(
  'posts',
  'SELECT id, title FROM posts WHERE slug = '''' ORDER BY id',
  'beitrag'
);

ALTER TABLE "board_games" ADD CONSTRAINT "board_games_slug_not_empty" CHECK (slug <> '');
ALTER TABLE "game_copies" ADD CONSTRAINT "game_copies_slug_not_empty" CHECK (slug <> '');
ALTER TABLE "events" ADD CONSTRAINT "events_slug_not_empty" CHECK (slug <> '');
ALTER TABLE "members" ADD CONSTRAINT "members_slug_not_empty" CHECK (slug <> '');
ALTER TABLE "posts" ADD CONSTRAINT "posts_slug_not_empty" CHECK (slug <> '');
