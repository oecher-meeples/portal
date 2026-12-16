import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import {
  DeleteObjectsCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "../src/lib/utils/prisma";
import {
  getS3Bucket,
  s3Region,
  trimTrailingSlash,
} from "../src/lib/utils/blob-url";
import {
  SNAPSHOT_BUCKET_DIR,
  SNAPSHOT_DATA_FILE,
  SNAPSHOT_DIR,
  type SnapshotFile,
} from "./seed-snapshot-files";
import { requireEnv } from "../src/lib/utils/require-env";

/** Eigener Client statt `utils/s3.ts`: dessen `server-only` bricht in Seed-Skripten. */
export function snapshotS3Client() {
  return new S3Client({
    endpoint: trimTrailingSlash(requireEnv("S3_ENDPOINT")),
    region: s3Region(),
    forcePathStyle: true,
    credentials: {
      accessKeyId: requireEnv("S3_ACCESS_KEY"),
      secretAccessKey: requireEnv("S3_SECRET_KEY"),
    },
  });
}

const CHUNK_SIZE = 1000;
const TRANSACTION_TIMEOUT_MS = 10 * 60 * 1000;

const quote = (identifier: string) => `"${identifier.replaceAll('"', '""')}"`;

const CONTENT_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".pdf": "application/pdf",
};

function listFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full) : [full];
  });
}

function readSnapshot(): SnapshotFile {
  const file = path.join(SNAPSHOT_DIR, SNAPSHOT_DATA_FILE);
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString("utf8"));
}

async function restoreTables(snapshot: SnapshotFile) {
  // Ohne Superuser gibt es kein `session_replication_role` — dann bricht das
  // Einspielen mit einer klaren Postgres-Meldung ab, statt Daten halb zu laden.
  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe(
        "SET LOCAL session_replication_role = replica",
      );
      // Migrationen legen Stammdaten an (Sprachen, erste Rechte): der Snapshot
      // bringt sie mit eigenen Ids mit, also vorher leeren — sonst kollidieren
      // sie, oder Verweise zeigen auf die falsche Zeile.
      await tx.$executeRawUnsafe(
        `TRUNCATE TABLE ${snapshot.tables.map((t) => quote(t.name)).join(", ")} CASCADE`,
      );
      for (const { name, rows } of snapshot.tables) {
        if (rows.length === 0) continue;
        // Spalten aus dem Snapshot: neue Spalten späterer Migrationen fallen
        // so auf ihren DB-Default zurück, statt als NULL eingefügt zu werden.
        const columns = Object.keys(rows[0]).map(quote).join(", ");
        const sql = `INSERT INTO ${quote(name)} (${columns}) SELECT ${columns} FROM jsonb_populate_recordset(NULL::${quote(name)}, $1::jsonb)`;
        for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
          await tx.$executeRawUnsafe(
            sql,
            JSON.stringify(rows.slice(i, i + CHUNK_SIZE)),
          );
        }
      }
    },
    { timeout: TRANSACTION_TIMEOUT_MS, maxWait: 30_000 },
  );
}

/** Serial-Spalten (z. B. Mitgliedsnummer) auf den höchsten eingespielten Wert. */
async function resyncSequences() {
  const columns = await prisma.$queryRaw<
    { table_name: string; column_name: string }[]
  >`SELECT table_name, column_name FROM information_schema.columns
    WHERE table_schema = 'public' AND column_default LIKE 'nextval%'`;
  for (const { table_name, column_name } of columns) {
    await prisma.$executeRawUnsafe(
      `SELECT setval(pg_get_serial_sequence($1, $2), COALESCE((SELECT MAX(${quote(column_name)}) FROM ${quote(table_name)}), 1), (SELECT COUNT(*) > 0 FROM ${quote(table_name)}))`,
      quote(table_name),
      column_name,
    );
  }
}

/** Spalten, die beim Nachziehen der Daten unverändert bleiben (Alter bleibt Alter). */
const DATES_NOT_SHIFTED = new Set(["birthDate"]);

/** Umweg beim Verschieben der Datumswerte (siehe `shiftDatesToToday`). */
const SHIFT_DETOUR_DAYS = 36_500;

/**
 * Zieht alle Datums-/Zeitwerte um die seit dem Export vergangenen Tage nach,
 * damit Events, Fristen und Ausleihen relativ zu „heute" so liegen wie beim
 * Export — wie es die früheren Demo-Seeds taten. Ganze Tage, damit
 * Uhrzeiten (Schichten, Öffnungszeiten) stehen bleiben.
 */
async function shiftDatesToToday(exportedAt: string) {
  const days = Math.floor((Date.now() - Date.parse(exportedAt)) / 86_400_000);
  if (!(days >= 1)) return;
  const columns = await prisma.$queryRaw<
    { table_name: string; column_name: string }[]
  >`SELECT c.table_name, c.column_name
    FROM information_schema.columns c
    JOIN information_schema.tables t
      ON t.table_schema = c.table_schema AND t.table_name = c.table_name
    WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'
      AND c.table_name <> '_prisma_migrations'
      AND c.data_type IN ('timestamp without time zone', 'timestamp with time zone', 'date')`;
  await prisma.$transaction(
    async (tx) => {
      for (const { table_name, column_name } of columns) {
        if (DATES_NOT_SHIFTED.has(column_name)) continue;
        // In zwei Schritten über einen Umweg: ein einzelnes `+ n Tage` stößt
        // bei Eindeutigkeitsregeln auf (Event-ID, Datum) an, wenn n kleiner
        // als die Spanne ist — der erste Tag landet kurz auf dem zweiten.
        for (const step of [days + SHIFT_DETOUR_DAYS, -SHIFT_DETOUR_DAYS]) {
          await tx.$executeRawUnsafe(
            `UPDATE ${quote(table_name)} SET ${quote(column_name)} = ${quote(column_name)} + ($1 || ' days')::interval WHERE ${quote(column_name)} IS NOT NULL`,
            String(step),
          );
        }
      }
    },
    { timeout: TRANSACTION_TIMEOUT_MS, maxWait: 30_000 },
  );
  console.log(`Snapshot: Datumswerte um ${days} Tage nachgezogen.`);
}

async function restoreBucket() {
  const root = path.join(SNAPSHOT_DIR, SNAPSHOT_BUCKET_DIR);
  const files = listFiles(root);
  if (files.length === 0) return;
  if (!process.env.S3_ENDPOINT) {
    console.warn(
      "Snapshot: S3_ENDPOINT nicht gesetzt — Bucket-Dateien (Profilbilder, Link-Icons) übersprungen.",
    );
    return;
  }
  const client = snapshotS3Client();
  for (const file of files) {
    const key = path.relative(root, file).split(path.sep).join("/");
    await client.send(
      new PutObjectCommand({
        Bucket: getS3Bucket(),
        Key: key,
        Body: fs.readFileSync(file),
        ContentType:
          CONTENT_TYPES[path.extname(file).toLowerCase()] ??
          "application/octet-stream",
      }),
    );
  }
  console.log(`Snapshot: ${files.length} Bucket-Dateien hochgeladen.`);
}

/**
 * `SEED_ADMIN_*` / `SEED_DEMO_PASSWORD` gelten auch für den Snapshot: der
 * Systemadmin bekommt die konfigurierte Mail/das Passwort, alle anderen
 * Logins das Demo-Passwort. Ohne diese Variablen bleibt der Snapshot-Stand
 * (Passwort `demo1234`).
 */
async function applyEnvCredentials() {
  const demoPassword = process.env.SEED_DEMO_PASSWORD?.trim();
  if (demoPassword) {
    await prisma.authAccount.updateMany({
      where: { providerId: "credential" },
      data: { password: await hashPassword(demoPassword) },
    });
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminEmail && !adminPassword) return;

  const adminLink = await prisma.userRole.findFirst({
    where: { role: { name: "sysadmin" } },
    select: { neonAuthUserId: true },
  });
  if (!adminLink?.neonAuthUserId) {
    throw new Error("Snapshot enthält keinen Systemadmin.");
  }
  const adminId = adminLink.neonAuthUserId;
  if (adminEmail) {
    await prisma.authUser.update({
      where: { id: adminId },
      data: { email: adminEmail },
    });
  }
  if (adminPassword) {
    await prisma.authAccount.updateMany({
      where: { userId: adminId, providerId: "credential" },
      data: { password: await hashPassword(adminPassword) },
    });
  }
}

/** Alle Zeilen aller Tabellen außer der Migrationshistorie löschen. */
async function wipeDatabase() {
  const tables = await prisma.$queryRaw<{ table_name: string }[]>`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      AND table_name <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE ${tables.map((t) => quote(t.table_name)).join(", ")} CASCADE`,
  );
}

/** Jedes Objekt im Bucket löschen — Uploads anderer Nutzer eingeschlossen. */
async function wipeBucket() {
  if (!process.env.S3_ENDPOINT) {
    console.warn("Reset: S3_ENDPOINT nicht gesetzt — Bucket nicht geleert.");
    return;
  }
  const client = snapshotS3Client();
  const Bucket = getS3Bucket();
  let deleted = 0;
  let token: string | undefined;
  do {
    const page = await client.send(
      new ListObjectsV2Command({ Bucket, ContinuationToken: token }),
    );
    const objects = (page.Contents ?? []).flatMap((o) =>
      o.Key ? [{ Key: o.Key }] : [],
    );
    if (objects.length > 0) {
      await client.send(
        new DeleteObjectsCommand({ Bucket, Delete: { Objects: objects } }),
      );
      deleted += objects.length;
    }
    token = page.NextContinuationToken;
  } while (token);
  console.log(`Reset: ${deleted} Bucket-Objekte gelöscht.`);
}

/**
 * Spielt den Demo-Snapshot ein. Ohne `reset` nur in eine leere, migrierte
 * Datenbank; mit `reset` wird vorher alles (Datenbank und Bucket) geleert —
 * nur für öffentliche Test-/Staging-Instanzen, die jeder verändern darf.
 */
export async function restoreDemoSnapshot({ reset = false } = {}) {
  if (reset) {
    await wipeDatabase();
    await wipeBucket();
  } else if ((await prisma.authUser.count()) > 0) {
    throw new Error(
      "Der Demo-Snapshot braucht eine leere Datenbank — `prisma migrate reset` ausführen und erneut seeden.",
    );
  }
  const snapshot = readSnapshot();
  const [latest] = await prisma.$queryRaw<{ name: string | null }[]>`
    SELECT MAX(migration_name) AS name FROM _prisma_migrations`;
  if (
    latest?.name &&
    snapshot.lastMigration &&
    latest.name > snapshot.lastMigration
  ) {
    console.warn(
      `Snapshot (Migration ${snapshot.lastMigration}) ist älter als die Datenbank (${latest.name}) — bei Fehlern neu exportieren: pnpm run db:snapshot:export.`,
    );
  }

  await restoreTables(snapshot);
  await resyncSequences();
  await shiftDatesToToday(snapshot.exportedAt);
  await restoreBucket();
  await applyEnvCredentials();
  console.log(
    `Snapshot eingespielt: ${snapshot.tables.reduce((n, t) => n + t.rows.length, 0)} Zeilen in ${snapshot.tables.length} Tabellen.`,
  );
}
