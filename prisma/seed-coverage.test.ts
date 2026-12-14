import { readFileSync } from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  SNAPSHOT_BUCKET_DIR,
  SNAPSHOT_DATA_FILE,
  SNAPSHOT_DIR,
  type SnapshotFile,
} from "./seed-snapshot-files";

/** Tabellen, die der Demo-Snapshot bewusst leer lässt (#531). Ein neues Model
 * gehört in den Snapshot (`pnpm run db:snapshot:export`) — nur mit Begründung
 * hierher. */
const WITHOUT_DEMO_DATA: Record<string, string> = {
  AuthSession: "entsteht beim Login",
  AuthVerification: "entsteht bei E-Mail-Bestätigung",
  LoginLog: "entsteht beim Login",
  RateLimitAttempt: "entsteht bei Fehlversuchen",
  PageView: "entsteht beim Seitenaufruf",
  CronRunLog: "entsteht beim Cron-Lauf",
  BankDataAccessLog: "enthielte echte Zugriffe auf Bankdaten",
  DeletionRequest: "Standardzustand ist der Testfall",
  InstagramConnection: "braucht ein echtes Token",
  PostInstagramDetails: "braucht ein echtes Instagram-Konto",
  PostImage: "braucht eine Datei im Blob-Speicher",
  LfgAttachment: "braucht eine Datei im Blob-Speicher",
  AutomatedNotificationDisable: "Standardzustand ist der Testfall",
  AutomatedNotificationOverride: "Standardzustand ist der Testfall",
};

const schema = readFileSync(path.join(__dirname, "schema.prisma"), "utf8");

/** Modellname → Tabellenname (`@@map`, sonst der Modellname selbst). */
const tableByModel = new Map(
  [...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map(
    ([, model, body]) => [
      model,
      body.match(/@@map\("([^"]+)"\)/)?.[1] ?? model,
    ],
  ),
);

const snapshot: SnapshotFile = JSON.parse(
  zlib
    .gunzipSync(
      readFileSync(
        path.join(__dirname, "..", SNAPSHOT_DIR, SNAPSHOT_DATA_FILE),
      ),
    )
    .toString("utf8"),
);
const rowCount = new Map(snapshot.tables.map((t) => [t.name, t.rows.length]));

describe("Demo-Snapshot", () => {
  it("deckt jedes Prisma-Model ab oder begründet die Ausnahme", () => {
    const missing = [...tableByModel]
      .filter(
        ([model, table]) =>
          !(model in WITHOUT_DEMO_DATA) && !(rowCount.get(table) ?? 0),
      )
      .map(([model]) => model);
    expect(missing).toEqual([]);
  });

  it("führt keine veralteten Ausnahmen", () => {
    expect(
      Object.keys(WITHOUT_DEMO_DATA).filter((name) => !tableByModel.has(name)),
    ).toEqual([]);
  });

  it("enthält keine Tabellen, die es im Schema nicht mehr gibt", () => {
    const tables = new Set(tableByModel.values());
    expect(
      snapshot.tables.map((t) => t.name).filter((name) => !tables.has(name)),
    ).toEqual([]);
  });

  it("enthält jede im Snapshot referenzierte Bucket-Datei", () => {
    const keys = [
      ...(snapshot.tables.find((t) => t.name === "meeples")?.rows ?? []).map(
        (row) => row.profilePictureKey,
      ),
      ...(
        snapshot.tables.find((t) => t.name === "important_links")?.rows ?? []
      ).map((row) => row.iconKey),
    ].filter((key): key is string => typeof key === "string" && key !== "");
    const missing = keys.filter((key) => {
      try {
        readFileSync(
          path.join(
            __dirname,
            "..",
            SNAPSHOT_DIR,
            SNAPSHOT_BUCKET_DIR,
            ...key.split("/"),
          ),
        );
        return false;
      } catch {
        return true;
      }
    });
    expect(missing).toEqual([]);
  });
});
