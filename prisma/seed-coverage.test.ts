import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** Tabellen, die der Demo-Seed bewusst leer lässt (#531). Ein neues Model
 * gehört in einen Seed — nur mit Begründung hierher. */
const WITHOUT_DEMO_DATA: Record<string, string> = {
  AuthSession: "entsteht beim Login",
  AuthVerification: "entsteht bei E-Mail-Bestätigung",
  InstagramConnection: "braucht ein echtes Token",
  PostInstagramDetails: "braucht ein echtes Instagram-Konto",
  PostImage: "braucht eine Datei im Blob-Speicher",
  LfgAttachment: "braucht eine Datei im Blob-Speicher",
  AutomatedNotificationDisable: "Standardzustand ist der Testfall",
  AutomatedNotificationOverride: "Standardzustand ist der Testfall",
};

/** Legt der Seed über Funktionen aus `src/lib` an (`linkContributors`,
 * Tag- und Versions-Import), die diese Textsuche nicht sieht. */
const SEEDED_VIA_LIB = [
  "Contributor",
  "BoardGameContributor",
  "Tag",
  "BoardGameTag",
  "BoardGameVersion",
  "BoardGameVersionPublisher",
];

/** Dateien aus #531; `create` ist dort nur hinter einer Vorab-Prüfung erlaubt. */
const FEATURE_SEEDS = [
  "seed-admin-extras.ts",
  "seed-bringbuy.ts",
  "seed-events.ts",
  "seed-extra-accounts.ts",
  "seed-history-extras.ts",
  "seed-ludothek-extras.ts",
  "seed-members-extras.ts",
  "seed-news-extras.ts",
];
const GUARDED_CREATES = ["gameHolding", "gameHoldingDispute"];

const read = (file: string) => readFileSync(path.join(__dirname, file), "utf8");

const seedSource = readdirSync(__dirname)
  .filter((file) => /^seed.*\.ts$/.test(file) && !file.endsWith(".test.ts"))
  .map(read)
  .join("\n");

const models = [...read("schema.prisma").matchAll(/^model (\w+) \{/gm)].map(
  (match) => match[1],
);

/** Direkt über den Delegate oder verschachtelt über ein Relationsfeld. */
function isSeeded(model: string) {
  const delegate = model[0].toLowerCase() + model.slice(1);
  const direct = new RegExp(`\\.${delegate}\\s*\\.(create|upsert)`);
  if (direct.test(seedSource)) return true;

  const relationFields = [
    ...read("schema.prisma").matchAll(
      new RegExp(`^\\s+(\\w+)\\s+${model}(\\[\\]|\\?)?(\\s|$)`, "gm"),
    ),
  ].map((match) => match[1]);
  return relationFields.some((field) =>
    new RegExp(`\\b${field}:\\s*\\{\\s*(create|upsert|connectOrCreate)`).test(
      seedSource,
    ),
  );
}

describe("Demo-Seed", () => {
  it("deckt jedes Prisma-Model ab oder begründet die Ausnahme", () => {
    const missing = models.filter(
      (model) =>
        !(model in WITHOUT_DEMO_DATA) &&
        !SEEDED_VIA_LIB.includes(model) &&
        !isSeeded(model),
    );
    expect(missing).toEqual([]);
  });

  it("führt keine veralteten Ausnahmen", () => {
    expect(
      [...Object.keys(WITHOUT_DEMO_DATA), ...SEEDED_VIA_LIB].filter(
        (name) => !models.includes(name),
      ),
    ).toEqual([]);
  });

  it.each(FEATURE_SEEDS)("%s legt nichts doppelt an", (file) => {
    const creates = [...read(file).matchAll(/\.(\w+)\s*\.create\(/g)]
      .map((match) => match[1])
      .filter((delegate) => !GUARDED_CREATES.includes(delegate));
    expect(creates).toEqual([]);
  });
});
