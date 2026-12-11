import { BoardGameKind, InstagramStatus } from "@prisma/client";
import { prisma } from "../src/lib/utils/prisma";
import {
  findOrCreateBoardGameTitle,
  uniqueBoardGameSlug,
} from "../src/lib/ludothek/board-game-title-lookup";
import { linkContributors } from "../src/lib/ludothek/taxonomy/contributors";
import { linkTags } from "../src/lib/ludothek/taxonomy/tags";
import {
  backfillDemoEdition,
  seedDemoEdition,
  createDemoGameCopy,
} from "./seed-data/demo-editions";
import { DEMO_GAMES } from "./seed-data/demo-games";
import { DEMO_EXPANSIONS } from "./seed-data/demo-expansions";
import { DEMO_PRIVATE_COLLECTION_POOL } from "./seed-data/demo-private-collection";
import { DEMO_DOWNLOADS } from "./seed-data/demo-downloads";
import { DEMO_LEGAL_DOCUMENTS } from "./seed-data/demo-legal-documents";
import { DEMO_POSTS } from "./seed-data/demo-posts";
import {
  ADMIN_ACCOUNT,
  DEMO_MEEPLE_1,
  DEMO_MEEPLE_2,
  DEMO_ROLE_ACCOUNTS,
} from "./seed-data/demo-accounts";
import { randomDemoContactFields } from "./seed-data/demo-contacts";
import { seedPermissions, seedRoles, assignRole } from "./seed-roles";
import { seedHelperRoles } from "./seed-helper-roles";
import { syncSystemAdminPermissions } from "../src/lib/auth/sysadmin-permissions";
import { seedDemoFamily } from "./seed-family";
import {
  seedDemoResignedMember,
  seedDemoAnonymisedMeeple,
} from "./seed-departed";
import { seedDemoBusyCopy, seedDemoLoanHistory } from "./seed-loans";
import { seedDemoChecks } from "./seed-checks";
import { seedDemoFeatures } from "./seed-demo-features";
import { seedBoardGameTraitTexts } from "./seed-board-game-traits";
import { seedTagDisplayNames } from "./seed-tags";
import { seedDemoLfgPosts } from "./seed-lfg";
import { seedDemoWantToPlay } from "./seed-want-to-play";
import { seedDemoMarketListings } from "./seed-marketplace";
import {
  upsertAuthUser,
  ensureMeeple,
  ensureDemoMember,
  ensureUnsortiertUnit,
  nextMemberNumber,
} from "./seed-shared";
import { resolveSeedProfile, seedReleaseInventory } from "./seed-release";
import { ANONYMER_MEEPLE_NAME } from "../src/lib/ludothek/anonymer-meeple";
import { slugify } from "../src/lib/utils/slug";

/** Gets a second `GameCopy` in the seed, so the multi-exemplar EAN-scan flow is
 * manually testable without a real second purchase. */
const DEMO_SECOND_COPY_TITLES = ["Catan"];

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

/**
 * Steht für den BGG-Import ein, solange der aus dieser Umgebung nicht erreichbar ist
 * (401/403 auf jede Anfrage an boardgamegeek.com). Titel, Spielerzahlen und Coverbilder
 * sind reale, per Wikipedia verifizierte Daten — kein BGG-Import, aber echte Spiele.
 */
async function seedDemoGames(adminMeepleId: string, keeperMeepleId: string) {
  const unsortiert = await ensureUnsortiertUnit(keeperMeepleId);

  const existingTitles = await prisma.boardGame.findMany({
    where: { title: { in: DEMO_GAMES.map((g) => g.title) } },
    select: { id: true, title: true },
  });
  const existingIdByTitle = new Map(existingTitles.map((g) => [g.title, g.id]));
  const usedSlugs = new Set(
    (await prisma.gameCopy.findMany({ select: { slug: true } })).map(
      (c) => c.slug,
    ),
  );
  const expansionTitles = new Set(DEMO_EXPANSIONS.map((e) => e.expansion));
  const gameIdByTitle = new Map<string, string>(existingIdByTitle);

  let createdTitleCount = 0;
  let createdCopyCount = 0;
  let backfilledCopyCount = 0;

  for (const game of DEMO_GAMES) {
    const existingId = existingIdByTitle.get(game.title);
    if (existingId) {
      backfilledCopyCount += await backfillDemoEdition(existingId, game);
      continue;
    }
    // `gameIdByTitle` (unlike `existingIdByTitle`) also picks up titles
    // created earlier in *this* loop — guards against an accidental
    // duplicate title within `DEMO_GAMES` itself, not just against titles
    // already in the DB from a previous run (see #183 follow-up: two
    // separate "Catan" entries silently created two separate titles).
    if (gameIdByTitle.has(game.title)) continue;

    const slug = await uniqueBoardGameSlug(prisma, game.title);
    const created = await prisma.boardGame.create({
      data: {
        title: game.title,
        slug,
        bggId: game.bggId,
        imageUrl: game.imageUrl,
        minPlayers: game.minPlayers,
        maxPlayers: game.maxPlayers,
        playTimeMinutes: game.playTimeMinutes,
        weight: game.weight,
        averageRating: game.averageRating,
        description: game.description,
        explainerVideoUrl: game.explainerVideoUrl,
        languageDependence: game.languageDependence,
        yearPublished: game.yearPublished,
        traits: game.traits,
        kind: expansionTitles.has(game.title)
          ? BoardGameKind.BOARDGAME_EXPANSION
          : BoardGameKind.BOARDGAME,
      },
    });
    await linkContributors(
      prisma,
      created.id,
      game.contributors.filter((c) => c.role !== "PUBLISHER"),
    );
    await linkTags(prisma, created.id, game.tags);
    // Verlage hängen an der Edition, nicht am Titel.
    const demoEdition = await seedDemoEdition(created.id, game);
    gameIdByTitle.set(game.title, created.id);
    createdTitleCount += 1;

    const copiesToCreate = DEMO_SECOND_COPY_TITLES.includes(game.title) ? 2 : 1;
    for (let i = 0; i < copiesToCreate; i += 1) {
      await createDemoGameCopy(
        created.id,
        game.title,
        unsortiert.id,
        adminMeepleId,
        usedSlugs,
        demoEdition.id,
      );
      createdCopyCount += 1;
    }
  }

  if (backfilledCopyCount > 0) {
    console.log(
      `${backfilledCopyCount} vorhandene Demo-Exemplare der deutschen Version zugeordnet.`,
    );
  }
  console.log(
    `${createdTitleCount} Demo-Titel angelegt (${createdCopyCount} Exemplare), ${DEMO_GAMES.length - createdTitleCount} Titel bereits vorhanden übersprungen.`,
  );

  for (const { baseGame, expansion } of DEMO_EXPANSIONS) {
    const baseGameId = gameIdByTitle.get(baseGame);
    const expansionId = gameIdByTitle.get(expansion);
    if (!baseGameId || !expansionId) {
      console.warn(
        `Überspringe GameCollection "${expansion}" → "${baseGame}": Titel nicht gefunden.`,
      );
      continue;
    }
    await prisma.gameCollection.upsert({
      where: { baseGameId_expansionId: { baseGameId, expansionId } },
      update: {},
      create: { baseGameId, expansionId },
    });
  }

  console.log(`${DEMO_EXPANSIONS.length} Erweiterungs-Zuordnungen angelegt.`);
}

/**
 * Seeds two demo meeples with 30 entries each from `DEMO_PRIVATE_COLLECTION_POOL`,
 * standing in for a real BGG collection sync (blocked in this environment, see
 * the comment above `seedDemoGames`). Upserts on `[meepleId, bggId]`, so re-running
 * the seed is idempotent.
 */
async function seedPrivateGameCollection(
  meepleId: string,
  pool: typeof DEMO_PRIVATE_COLLECTION_POOL,
) {
  for (const game of pool) {
    // Same title find-or-create (by bggId) as the club Ludothek — a private
    // entry and a club copy of the same BGG title share one BoardGame row.
    const title = await findOrCreateBoardGameTitle({
      title: game.title,
      bggId: game.bggId,
      imageUrl: game.imageUrl,
      minPlayers: game.minPlayers,
      maxPlayers: game.maxPlayers,
      playTimeMinutes: game.playTimeMinutes,
    });

    await prisma.privateGameCollectionEntry.upsert({
      where: {
        meepleId_boardGameId: { meepleId, boardGameId: title.id },
      },
      update: { syncedAt: new Date() },
      create: { meepleId, boardGameId: title.id, syncedAt: new Date() },
    });
  }

  console.log(
    `${pool.length} private Sammlungseinträge für Meeple ${meepleId} angelegt.`,
  );
}

/** Login, Meeple *und* Member (Adresse + IBAN, #328) für einen der festen
 * Demo-Accounts aus `demo-accounts.ts`, plus zufällige Kontaktfelder. Gibt
 * beide Ids zurück — `memberId` u. a. für die Demo-Ausleihhistorie
 * (`seed-loans.ts`), die an `Member`, nicht an `Meeple` hängt. */
async function ensureDemoAccountWithMember(
  account: (typeof DEMO_ROLE_ACCOUNTS)[number] | typeof ADMIN_ACCOUNT,
  role: string,
) {
  const userId = await upsertAuthUser(account);
  await assignRole(userId, role);
  const meeple = await ensureMeeple(userId, account.name);
  await prisma.meeple.update({
    where: { id: meeple.id },
    data: randomDemoContactFields(account.email),
  });
  const member = await ensureDemoMember(meeple.id, account);
  return { meepleId: meeple.id, memberId: member.id };
}

async function seedDemoMeeples() {
  // Nacheinander, nicht per Promise.all: beide ziehen sonst dieselbe
  // `nextMemberNumber()` und verletzen auf einer frischen DB den Unique-Key.
  const lea = await ensureDemoAccountWithMember(DEMO_MEEPLE_1, "Meeple");
  const tobias = await ensureDemoAccountWithMember(DEMO_MEEPLE_2, "Meeple");

  await seedPrivateGameCollection(
    lea.meepleId,
    DEMO_PRIVATE_COLLECTION_POOL.slice(0, 30),
  );
  await seedPrivateGameCollection(
    tobias.meepleId,
    DEMO_PRIVATE_COLLECTION_POOL.slice(30, 60),
  );

  await seedDemoWantToPlay(
    lea.meepleId,
    DEMO_PRIVATE_COLLECTION_POOL.slice(30, 34),
  );
  await seedDemoWantToPlay(
    tobias.meepleId,
    DEMO_PRIVATE_COLLECTION_POOL.slice(0, 4),
  );

  return {
    leaMeepleId: lea.meepleId,
    tobiasMeepleId: tobias.meepleId,
    memberIds: [lea.memberId, tobias.memberId],
  };
}

/**
 * Ein Account je Vereinsamt (DEMO_ROLE_ACCOUNTS) — Login zum Durchklicken jeder Rolle.
 * Gibt die Meeple-Id je Rolle zurück, z. B. damit `seedDemoGames` die
 * Unsortiert-Einheit dem Kassenwart als Keeper zuweisen kann.
 */
async function seedDemoRoleAccounts() {
  const meepleIdByRole = new Map<string, string>();
  const memberIds: string[] = [];

  for (const account of DEMO_ROLE_ACCOUNTS) {
    const { meepleId, memberId } = await ensureDemoAccountWithMember(
      account,
      account.role,
    );
    meepleIdByRole.set(account.role, meepleId);
    memberIds.push(memberId);
  }

  console.log(
    `${DEMO_ROLE_ACCOUNTS.length} Rollen-Demo-Accounts angelegt/übersprungen.`,
  );

  return { meepleIdByRole, memberIds };
}

/** Upsertet auf `slug`, damit ein Re-Seed die Demo-Beiträge nicht dupliziert. */
async function seedDemoPosts() {
  for (const post of DEMO_POSTS) {
    await prisma.post.upsert({
      where: { slug: post.slug },
      update: {},
      create: {
        slug: post.slug,
        type: post.type,
        title: post.title,
        excerpt: post.excerpt,
        body: post.body,
        date: new Date(post.date),
        author: post.author,
        location: post.location,
        internal: post.internal,
        instagram: post.instagram,
        coverImageUrl: post.coverImageUrl,
        ...(post.instagram
          ? {
              instagramDetails: { create: { status: InstagramStatus.PENDING } },
            }
          : {}),
      },
    });
  }

  console.log(`${DEMO_POSTS.length} Demo-Beiträge angelegt/übersprungen.`);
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

/**
 * Grundbestand, den jede Instanz braucht — auch eine frische Self-Hosting-
 * Installation ohne Demo-Daten: Admin-Login (sysadmin), Rechte/Rollen,
 * Spieleigenschafts-Texte, Tag-Anzeigenamen sowie Rechtliches/Downloads (früher hart codiert,
 * im Admin-UI nur bearbeitbar, nicht neu anlegbar bzw. auf Dateien unter
 * `public/downloads/` zeigend).
 */
async function seedBase() {
  const adminUserId = await upsertAuthUser(ADMIN_ACCOUNT);
  await seedPermissions();
  await seedRoles();
  await seedHelperRoles();
  await seedBoardGameTraitTexts();
  await seedTagDisplayNames();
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
 * `develop` (Default für `pnpm db:seed` lokal) = Demo-Daten,
 * `release` (Default im Docker-Entrypoint) = echter Vereinsbestand aus
 * `seed-data/release-inventory.csv`, ohne Demo-Konten.
 */
async function main() {
  const profile = resolveSeedProfile(process.env.SEED_PROFILE);

  if (process.env.SEED_ONLY_IF_EMPTY === "true") {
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

  const adminMeeple = await seedBase();
  if (profile === "release") {
    await seedReleaseInventory(adminMeeple.id);
  } else {
    await seedDemoData(adminMeeple.id);
  }
  await ensureAnonymerMeeple();

  console.log(`Seed abgeschlossen (Profil: ${profile}).`);
}

async function seedDemoData(adminMeepleId: string) {
  await prisma.meeple.update({
    where: { id: adminMeepleId },
    data: randomDemoContactFields(ADMIN_ACCOUNT.email),
  });
  const adminMember = await ensureDemoMember(adminMeepleId, ADMIN_ACCOUNT);

  const { meepleIdByRole, memberIds: roleMemberIds } =
    await seedDemoRoleAccounts();
  const spielewartMeepleId = meepleIdByRole.get("Spielewart");
  if (!spielewartMeepleId) {
    throw new Error("Spielewart-Demo-Account wurde nicht angelegt.");
  }
  await seedDemoGames(adminMeepleId, spielewartMeepleId);
  const {
    leaMeepleId,
    tobiasMeepleId,
    memberIds: demoMeepleMemberIds,
  } = await seedDemoMeeples();
  const {
    vaterMeepleId,
    mutterMeepleId,
    memberIds: familyMemberIds,
  } = await seedDemoFamily();
  const { memberId: resignedMemberId } = await seedDemoResignedMember();
  await seedDemoAnonymisedMeeple();
  await seedDemoPosts();

  // Schlüssel für LFG-/Marktplatz-Demo-Daten (`seed-data/demo-lfg.ts`,
  // `seed-data/demo-marketplace.ts`) — lowercase, unabhängig vom Rollennamen.
  const meepleIdByKey = new Map<string, string>([
    ["admin", adminMeepleId],
    ["lea", leaMeepleId],
    ["tobias", tobiasMeepleId],
    ["vater", vaterMeepleId],
    ["mutter", mutterMeepleId],
    ...[...meepleIdByRole].map(
      ([role, id]) => [role.toLowerCase(), id] as const,
    ),
  ]);
  await seedDemoLfgPosts(meepleIdByKey);
  await seedDemoMarketListings(meepleIdByKey);

  // Kleine Ausleihhistorie über alle Demo-Vereinsmitglieder verteilt (siehe
  // `seed-loans.ts`) — bewusst inklusive des ausgetretenen Mitglieds, aber
  // ohne das anonymisierte Alt-Meeple (das hat kein `Member` mehr) und ohne
  // das Sammelkonto "Anonymer Meeple".
  const activeMemberIds = [
    ...roleMemberIds,
    ...demoMeepleMemberIds,
    ...familyMemberIds,
  ];
  await seedDemoLoanHistory(
    [adminMember.id, ...activeMemberIds, resignedMemberId],
    spielewartMeepleId,
  );
  await seedDemoBusyCopy(demoMeepleMemberIds, spielewartMeepleId);
  // Nach den Aufenthalten: Kontrollen nur an Exemplaren im Lager (#599).
  await seedDemoChecks(spielewartMeepleId);
  await seedDemoFeatures(meepleIdByKey, activeMemberIds);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
