import { prisma } from "../src/lib/utils/prisma";
import { DEMO_DOWNLOADS } from "./seed-data/demo-downloads";
import { DEMO_LEGAL_DOCUMENTS } from "./seed-data/demo-legal-documents";
import { ADMIN_ACCOUNT } from "./seed-data/demo-accounts";
import { seedPermissions, seedRoles, assignRole } from "./seed-roles";
import { seedHelperRoles } from "./seed-helper-roles";
import { syncSystemAdminPermissions } from "../src/lib/auth/sysadmin-permissions";
import { seedBoardGameTraitTexts } from "./seed-board-game-traits";
import { seedTagDisplayNames } from "./seed-tags";
import { upsertAuthUser, ensureMeeple, nextMemberNumber } from "./seed-shared";
import { resolveSeedProfile, seedReleaseInventory } from "./seed-release";
import { restoreDemoSnapshot } from "./seed-snapshot";
import { ANONYMER_MEEPLE_NAME } from "../src/lib/ludothek/anonymer-meeple";
import { slugify } from "../src/lib/utils/slug";

/** Kein Unique-Feld erlaubt hier ein Upsert: `neonAuthUserId` ist `null` (kein
 * Login), und mehrere `NULL`-Zeilen sind in Postgres zulässig — also
 * find-or-create über den Displaynamen, statt (fälschlich) auf `neonAuthUserId`
 * zu upserten und dabei bei jedem Lauf eine weitere Zeile anzulegen. */
/**
 * Dauerhaftes Sammelkonto "Anonymer Meeple" (#333) — Ziel jeder "an extern
 * weitergegeben"-Aktion, deren Empfänger:in kein eigenes Vereinsmitglied ist.
 * Kein Login (`neonAuthUserId: null`), keine echten Personendaten. Bekommt
 * trotzdem eine begleitende `Member`-Zeile (bewusste Modellierungs-
 * entscheidung, siehe Kommentar in `holdings.ts` bei `handOverToExternal()`):
 * `GameHolding.vereinsmitgliedId` ist nicht nullable-für-Freitext gebaut,
 * daher braucht auch dieses Sammelkonto ein `Member`-Ziel — ohne
 * `firstName`/`lastName`/Adresse, nur zum Halten der Fremdschlüssel-Referenz.
 */
async function ensureAnonymerMeeple() {
  const meeple =
    (await prisma.meeple.findFirst({
      // `anonymizedAt: null` grenzt gegen `seedDemoAnonymisedMeeple()`
      // (`seed-departed.ts`) ab: dessen Alt-Meeple trägt denselben
      // `displayName` und ebenfalls `neonAuthUserId: null`, ist aber ein
      // Stufe-2-anonymisierter Einzelfall, kein Sammelkonto (siehe
      // `anonymisedMeepleDisplayName()`-Kommentar zum Unterschied).
      where: {
        displayName: ANONYMER_MEEPLE_NAME,
        neonAuthUserId: null,
        anonymizedAt: null,
      },
    })) ??
    (await prisma.meeple.create({
      data: { displayName: ANONYMER_MEEPLE_NAME },
    }));

  const existingMember = await prisma.member.findUnique({
    where: { meepleId: meeple.id },
  });
  if (existingMember) return { meeple, member: existingMember };

  const member = await prisma.member.create({
    data: {
      memberNumber: await nextMemberNumber(),
      slug: slugify(ANONYMER_MEEPLE_NAME),
      email: "anonymer-meeple@oecher-meeples.invalid",
      meepleId: meeple.id,
      joinedAt: new Date(),
    },
  });

  return { meeple, member };
}

/** Upsertet auf `fileKey`, damit ein Re-Seed die migrierten Bestandsdateien nicht dupliziert. */
async function seedDemoDownloads() {
  for (const download of DEMO_DOWNLOADS) {
    await prisma.download.upsert({
      where: { fileKey: download.fileKey },
      update: {},
      create: download,
    });
  }

  console.log(`${DEMO_DOWNLOADS.length} Downloads angelegt/übersprungen.`);
}

/** Upsertet auf `slug`, damit ein Re-Seed die migrierten Rechtliches-Inhalte nicht dupliziert. */
async function seedDemoLegalDocuments() {
  for (const doc of DEMO_LEGAL_DOCUMENTS) {
    await prisma.legalDocument.upsert({
      where: { slug: doc.slug },
      update: {},
      create: doc,
    });
  }

  console.log(
    `${DEMO_LEGAL_DOCUMENTS.length} Rechtliches-Dokumente angelegt/übersprungen.`,
  );
}

/** Rechte, Rollen und Texte, die der Code vorgibt — idempotent, damit auch ein
 * älterer Demo-Snapshot nach neuen Rechten/Rollen aufholt. */
async function seedReferenceData() {
  await seedPermissions();
  await seedRoles();
  await seedHelperRoles();
  await seedBoardGameTraitTexts();
  await seedTagDisplayNames();
}

/**
 * Grundbestand, den jede Instanz braucht — auch eine frische Self-Hosting-
 * Installation ohne Demo-Daten: Admin-Login (sysadmin), Rechte/Rollen,
 * Spieleigenschafts-Texte, Tag-Anzeigenamen sowie Rechtliches/Downloads (früher hart codiert,
 * im Admin-UI nur bearbeitbar, nicht neu anlegbar bzw. auf Dateien unter
 * `public/downloads/` zeigend).
 */
async function seedBase() {
  const adminUserId = await upsertAuthUser(ADMIN_ACCOUNT);
  await seedReferenceData();
  await assignRole(adminUserId, "sysadmin");
  await seedDemoDownloads();
  await seedDemoLegalDocuments();
  return ensureMeeple(adminUserId, ADMIN_ACCOUNT.name);
}

/**
 * Docker-Entrypoint (`docker/app/entrypoint.sh`) setzt
 * `SEED_ONLY_IF_EMPTY=true`: dann wird nur eine DB ohne Auth-User geseedet,
 * damit ein Container-Neustart weder Admin-Passwort noch Daten überschreibt.
 *
 * `SEED_PROFILE` (#603) wählt, was nach `seedBase()` kommt:
 * `develop` (Default für `pnpm db:seed` lokal) = Demo-Snapshot
 * (`seed-data/snapshot/`, Export: `pnpm run db:snapshot:export`),
 * `release` (Default im Docker-Entrypoint) = echter Vereinsbestand aus
 * `seed-data/release-inventory.csv`, ohne Demo-Konten.
 */
async function main() {
  const profile = resolveSeedProfile(process.env.SEED_PROFILE);
  const reset = process.env.SEED_RESET === "true";
  if (reset) {
    // Löscht die gesamte Datenbank und den Bucket — nie auf einer echten
    // Vereinsinstanz. `ENVIRONMENT` setzt das Deployment (docker-compose.yml).
    if (profile !== "develop" || process.env.ENVIRONMENT !== "preview") {
      throw new Error(
        "SEED_RESET ist nur mit SEED_PROFILE=develop und ENVIRONMENT=preview erlaubt.",
      );
    }
  }

  if (!reset && process.env.SEED_ONLY_IF_EMPTY === "true") {
    if ((await prisma.authUser.count()) > 0) {
      // #1066: neue Rechte erreichen den Systemadmin auch ohne Seed.
      await syncSystemAdminPermissions();
      console.log("Seed übersprungen: Datenbank enthält bereits Auth-User.");
      return;
    }
    // Kein Fallback auf das Dev-Default-Passwort "admin" in einer frischen
    // Self-Hosting-Instanz.
    if (!process.env.SEED_ADMIN_EMAIL || !process.env.SEED_ADMIN_PASSWORD) {
      throw new Error(
        "Leere Datenbank: SEED_ADMIN_EMAIL und SEED_ADMIN_PASSWORD müssen für den ersten Start gesetzt sein.",
      );
    }
  }

  if (profile === "release") {
    const adminMeeple = await seedBase();
    await seedReleaseInventory(adminMeeple.id);
  } else {
    // Demo-Snapshot statt handgeschriebener Demo-Seeds (siehe seed-snapshot.ts).
    await restoreDemoSnapshot({ reset });
    await seedReferenceData();
    await syncSystemAdminPermissions();
  }
  await ensureAnonymerMeeple();

  console.log(`Seed abgeschlossen (Profil: ${profile}).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
