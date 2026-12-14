import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { prisma } from "../src/lib/utils/prisma";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getS3Bucket } from "../src/lib/utils/blob-url";
import { snapshotS3Client } from "../prisma/seed-snapshot";
import {
  SNAPSHOT_BUCKET_DIR,
  SNAPSHOT_DATA_FILE,
  SNAPSHOT_DIR,
  type SnapshotFile,
} from "../prisma/seed-snapshot-files";

/**
 * Exportiert die lokale Datenbank als Demo-Snapshot (`prisma/seed-data/
 * snapshot/`): Daten als JSON (gzip) plus die in der DB referenzierten
 * Bucket-Dateien. Quelle muss bereits anonymisiert sein — der Export prüft
 * das nicht.
 *
 * Aufruf: `pnpm run db:snapshot:export` (liest DATABASE_URL und S3_* aus
 * `.env.local`).
 */

/** Laufzeit-/Sitzungsdaten, die in einer frischen Instanz nichts verloren haben. */
const EXCLUDED_TABLES = new Set([
  "_prisma_migrations",
  "auth_sessions",
  "auth_verifications",
  "login_logs",
  "rate_limit_attempts",
  "page_views",
  "cron_run_logs",
  "bank_data_access_logs",
]);

/**
 * Abfrage-Überschreibungen je Tabelle. Downloads im Bucket sind echte
 * Vereinsdokumente und gehören nicht in den Snapshot — nur die App-Pfade
 * (`/downloads/…`, liegen in `public/`) bleiben. Marktplatz-Bilder sind
 * BGG-Fotos mit Rechten Dritter.
 */
const TABLE_QUERIES: Record<string, string> = {
  downloads: `SELECT to_jsonb(t) AS row FROM "downloads" t WHERE t."fileKey" LIKE '/%'`,
  // Anleitungen liegen im Bucket und fehlen im Snapshot — Verweis lösen.
  helper_roles: `SELECT to_jsonb(t) || jsonb_build_object('guideDownloadId', (SELECT d.id FROM "downloads" d WHERE d.id = t."guideDownloadId" AND d."fileKey" LIKE '/%')) AS row FROM "helper_roles" t`,
  market_listings: `SELECT to_jsonb(t) || '{"imageKeys": []}'::jsonb AS row FROM "market_listings" t`,
};

/** `Tabelle.Spalte`, deren Wert ein Bucket-Key ist und mitgenommen wird. */
const BUCKET_KEY_COLUMNS = [
  ["meeples", "profilePictureKey"],
  ["important_links", "iconKey"],
] as const;

/** Jede Fremdschlüssel-Referenz muss im Snapshot auflösbar sein — Gefiltertes
 * (ausgeschlossene Tabellen, Bucket-Downloads) darf keine Waisen hinterlassen. */
async function assertForeignKeysResolve(snapshot: SnapshotFile) {
  const fks = await prisma.$queryRaw<
    {
      child: string;
      parent: string;
      child_cols: string[];
      parent_cols: string[];
    }[]
  >`SELECT c.conrelid::regclass::text AS child, c.confrelid::regclass::text AS parent,
      ARRAY(SELECT a.attname::text FROM unnest(c.conkey) WITH ORDINALITY k(n, o) JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.n ORDER BY k.o) AS child_cols,
      ARRAY(SELECT a.attname::text FROM unnest(c.confkey) WITH ORDINALITY k(n, o) JOIN pg_attribute a ON a.attrelid = c.confrelid AND a.attnum = k.n ORDER BY k.o) AS parent_cols
    FROM pg_constraint c WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace`;
  const rowsOf = new Map(snapshot.tables.map((t) => [t.name, t.rows]));
  const keyOf = (row: Record<string, unknown>, cols: string[]) =>
    JSON.stringify(cols.map((col) => row[col]));
  const orphans: string[] = [];
  for (const fk of fks) {
    const children = rowsOf.get(fk.child);
    if (!children) continue;
    const parents = new Set(
      (rowsOf.get(fk.parent) ?? []).map((row) => keyOf(row, fk.parent_cols)),
    );
    for (const row of children) {
      if (fk.child_cols.some((col) => row[col] == null)) continue;
      if (!parents.has(keyOf(row, fk.child_cols))) {
        orphans.push(`${fk.child}.${fk.child_cols.join(",")} → ${fk.parent}`);
        break;
      }
    }
  }
  if (orphans.length > 0) {
    throw new Error(`Snapshot hat verwaiste Verweise:\n${orphans.join("\n")}`);
  }
}

async function main() {
  const tables = await prisma.$queryRaw<{ table_name: string }[]>`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    ORDER BY table_name`;
  const [latest] = await prisma.$queryRaw<{ name: string | null }[]>`
    SELECT MAX(migration_name) AS name FROM _prisma_migrations`;

  const snapshot: SnapshotFile = {
    version: 1,
    exportedAt: new Date().toISOString(),
    lastMigration: latest?.name ?? null,
    tables: [],
  };
  for (const { table_name: name } of tables) {
    if (EXCLUDED_TABLES.has(name)) continue;
    const query =
      TABLE_QUERIES[name] ??
      `SELECT to_jsonb(t) AS row FROM "${name}" t ORDER BY 1`;
    const result =
      await prisma.$queryRawUnsafe<{ row: Record<string, unknown> }[]>(query);
    snapshot.tables.push({ name, rows: result.map((r) => r.row) });
  }

  await assertForeignKeysResolve(snapshot);

  const dir = SNAPSHOT_DIR;
  fs.rmSync(path.join(dir, SNAPSHOT_BUCKET_DIR), {
    recursive: true,
    force: true,
  });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(
    path.join(dir, SNAPSHOT_DATA_FILE),
    zlib.gzipSync(JSON.stringify(snapshot), { level: 9 }),
  );

  const keys = new Set<string>();
  for (const [table, column] of BUCKET_KEY_COLUMNS) {
    const rows = snapshot.tables.find((t) => t.name === table)?.rows ?? [];
    for (const row of rows) {
      const value = row[column];
      if (typeof value === "string" && value && !value.startsWith("/")) {
        keys.add(value);
      }
    }
  }
  const s3 = snapshotS3Client();
  for (const key of keys) {
    const object = await s3
      .send(new GetObjectCommand({ Bucket: getS3Bucket(), Key: key }))
      .catch(() => null);
    if (!object?.Body) {
      console.warn(`Bucket-Objekt fehlt, übersprungen: ${key}`);
      continue;
    }
    const target = path.join(dir, SNAPSHOT_BUCKET_DIR, ...key.split("/"));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, await object.Body.transformToByteArray());
  }

  const rowCount = snapshot.tables.reduce((n, t) => n + t.rows.length, 0);
  console.log(
    `Snapshot geschrieben: ${rowCount} Zeilen, ${snapshot.tables.length} Tabellen, ${keys.size} Bucket-Dateien → ${dir}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
