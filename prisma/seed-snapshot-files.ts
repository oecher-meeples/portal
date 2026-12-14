/**
 * Demo-Snapshot (Profil `develop`): ein anonymisierter Datenbestand samt
 * Bucket-Dateien, erzeugt mit `pnpm run db:snapshot:export`. Er ersetzt die
 * früheren handgeschriebenen Demo-Seeds — Staging, lokale Entwicklung und
 * `prisma migrate reset` starten alle vom selben Stand.
 *
 * Relativ zum Arbeitsverzeichnis — lokal das Repo, im Container `/app/db`
 * (das Dockerfile legt die Dateien dort unter demselben Pfad ab).
 */
export const SNAPSHOT_DIR = "prisma/seed-data/snapshot";
export const SNAPSHOT_DATA_FILE = "data.json.gz";
export const SNAPSHOT_BUCKET_DIR = "bucket";

export type SnapshotFile = {
  version: 1;
  exportedAt: string;
  /** Letzte Migration beim Export — Warnung, wenn die Ziel-DB weiter ist. */
  lastMigration: string | null;
  tables: { name: string; rows: Record<string, unknown>[] }[];
};
