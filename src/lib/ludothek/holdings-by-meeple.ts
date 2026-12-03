import {
  ProfilePictureVisibility,
  type RuleBookLanguage,
} from "@prisma/client";
import { prisma } from "@/lib/utils/prisma";
import { formatLocationChain } from "@/lib/ludothek/holdings-lookup";
import { externalNameFromNote, holderName } from "@/lib/ludothek/holder-name";
import { findAnonymerMeepleMember } from "@/lib/ludothek/anonymer-meeple";
import {
  findContactPeople,
  type ContactPerson,
} from "@/lib/members/recorded-by";

/**
 * One physical copy currently at a Vereinsmitglied, for
 * `getActiveHoldingsByMeeple()`. Carries the fields `GameActionsMenu` needs
 * (#272-Folge) — zustand is always "ausgeliehen-*" here (a person-Holding by
 * definition), so unlike `admin-bestand-rows.ts` there is no unit chain to walk.
 */
export type ActiveMeepleHolding = {
  holdingId: string;
  /** Notiz der Buchung — nur in den Ansichten des Spielewarts gefüllt. */
  note: string | null;
  /** Wer gebucht hat, samt Kontaktdaten (#854). */
  recordedBy: ContactPerson | null;
  gameCopyId: string;
  boardGameId: string;
  boardGameTitle: string;
  /** Für den Link zur Spieledetailseite (`/ludothek/[slug]`, #457). */
  boardGameSlug: string;
  boardGameImageUrl: string | null;
  startedAt: Date;
  locationChain: string;
  condition: string | null;
  ruleBookLanguages: RuleBookLanguage[];
  inventoryNumber: number | null;
  /** Offene Weitergabe/Ausleihe, die die empfangende Person noch nicht
   * bestätigt hat (#406). */
  isUnconfirmed: boolean;
};

/** All active holdings for one Vereinsmitglied, for the accordion in #272's
 * overview page. `verfuegbar` (#333) tells whether the Member has a reachable
 * Portal-Konto; Adresse/Telefon are always carried here — the caller decides
 * whether to render them, gated behind `games:manage`. */
export type MeepleWithActiveHoldings = {
  /** Gesetzt beim Sammelkonto: ein Eintrag je Notiz, `searchName` ist der
   * Name daraus (leer ohne Notiz). */
  anonymous: { note: string | null; searchName: string } | null;
  /** Eindeutig je Eintrag — das Sammelkonto hat mehrere. */
  entryKey: string;
  vereinsmitgliedId: string;
  memberName: string;
  /** `null` ohne verknüpftes Meeple-Konto (z. B. MiniMeeple) — `ContactDialog`
   * bekommt dann keinen `meepleId`-Trigger, der Name bleibt reiner Text. */
  meepleId: string | null;
  /** Für das Hover-Popup mit Bild auf den Namen (#412-Folgefeedback) —
   * `null`, wenn kein Meeple-Konto verknüpft ist (dann bleibt es beim
   * Initialen-Fallback). */
  profilePictureUrl: string | null;
  profilePictureVisibility: ProfilePictureVisibility;
  verfuegbar: boolean;
  street: string | null;
  postalCode: string | null;
  city: string | null;
  phone: string | null;
  holdings: ActiveMeepleHolding[];
};

/**
 * Every currently open person-`GameHolding`, grouped by Vereinsmitglied
 * (#272, #333) — "wo befinden sich Spiele gerade physisch", not the narrower
 * Ausleihe-Definition from CONTEXT.md. Deliberate deviation from
 * `isLoanHolding()`: a Member who is merely receiving a RETURN for storage
 * (not borrowing) still shows up here, since the game is physically with them
 * either way.
 */
export async function getActiveHoldingsByMeeple(): Promise<
  MeepleWithActiveHoldings[]
> {
  const holdings = await prisma.gameHolding.findMany({
    where: { vereinsmitgliedId: { not: null }, endedAt: null },
    orderBy: { startedAt: "asc" },
    select: {
      id: true,
      note: true,
      recordedByMeepleId: true,
      gameCopyId: true,
      startedAt: true,
      confirmedAt: true,
      vereinsmitglied: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          street: true,
          postalCode: true,
          city: true,
          phone: true,
          meeple: {
            select: {
              id: true,
              displayName: true,
              neonAuthUserId: true,
              profilePictureUrl: true,
              profilePictureVisibility: true,
            },
          },
        },
      },
      gameCopy: {
        select: {
          condition: true,
          ruleBookLanguages: true,
          inventoryNumber: true,
          boardGame: {
            select: { id: true, title: true, slug: true, imageUrl: true },
          },
        },
      },
    },
  });

  const [anonymousMember, recorders] = await Promise.all([
    findAnonymerMeepleMember(),
    findContactPeople(holdings.map((holding) => holding.recordedByMeepleId)),
  ]);

  const byMember = new Map<string, MeepleWithActiveHoldings>();
  for (const holding of holdings) {
    const member = holding.vereinsmitglied;
    if (!member) continue;

    // Diese Ansicht ist `games:manage` vorbehalten: echte Namen.
    const name = holderName(member, true);
    // #854: beim Sammelkonto je Notiz ein Eintrag; Groß-/Kleinschreibung
    // und Leerzeichen am Rand zählen nicht.
    const isAnonymous = member.id === anonymousMember?.id;
    const searchName = externalNameFromNote(holding.note);
    const entryKey = isAnonymous
      ? `${member.id}:${searchName.toLowerCase()}`
      : member.id;
    const entry = byMember.get(entryKey) ?? {
      anonymous: isAnonymous ? { note: holding.note, searchName } : null,
      entryKey,
      vereinsmitgliedId: member.id,
      memberName: name,
      meepleId: member.meeple?.id ?? null,
      profilePictureUrl: member.meeple?.profilePictureUrl ?? null,
      profilePictureVisibility:
        member.meeple?.profilePictureVisibility ??
        ProfilePictureVisibility.INTERN,
      verfuegbar: Boolean(member.meeple?.neonAuthUserId),
      street: member.street,
      postalCode: member.postalCode,
      city: member.city,
      phone: member.phone,
      holdings: [],
    };
    entry.holdings.push({
      holdingId: holding.id,
      note: holding.note,
      recordedBy: recorders.get(holding.recordedByMeepleId) ?? null,
      gameCopyId: holding.gameCopyId,
      boardGameId: holding.gameCopy.boardGame.id,
      boardGameTitle: holding.gameCopy.boardGame.title,
      boardGameSlug: holding.gameCopy.boardGame.slug,
      boardGameImageUrl: holding.gameCopy.boardGame.imageUrl,
      startedAt: holding.startedAt,
      locationChain: formatLocationChain({
        responsibleName: name,
        unitChain: "",
      }),
      condition: holding.gameCopy.condition,
      ruleBookLanguages: holding.gameCopy.ruleBookLanguages,
      inventoryNumber: holding.gameCopy.inventoryNumber,
      isUnconfirmed: !holding.confirmedAt,
    });
    byMember.set(entryKey, entry);
  }

  return [...byMember.values()].sort((a, b) =>
    a.memberName.localeCompare(b.memberName, "de"),
  );
}

/** Total count of currently active person-`GameHolding`s, für die Ausleihen-Karte
 * auf `admin/bestand` (#272-Folge) — same scope as {@link getActiveHoldingsByMeeple}. */
export async function countActiveMeepleHoldings(): Promise<number> {
  return prisma.gameHolding.count({
    where: { vereinsmitgliedId: { not: null }, endedAt: null },
  });
}

/** Aktive Ausleihen genau eines Vereinsmitglieds, für den
 * Vereinsspiele-Bereich der Profilseite (#383) — dieselbe Zeilenform wie
 * {@link getActiveHoldingsByMeeple}, nur schon auf ein Mitglied gefiltert. */
export async function getActiveHoldingsForMember(
  memberId: string,
): Promise<ActiveMeepleHolding[]> {
  const holdings = await prisma.gameHolding.findMany({
    where: { vereinsmitgliedId: memberId, endedAt: null },
    orderBy: { startedAt: "asc" },
    select: {
      id: true,
      gameCopyId: true,
      startedAt: true,
      confirmedAt: true,
      gameCopy: {
        select: {
          condition: true,
          ruleBookLanguages: true,
          inventoryNumber: true,
          boardGame: {
            select: { id: true, title: true, slug: true, imageUrl: true },
          },
        },
      },
    },
  });

  return holdings.map((holding) => ({
    holdingId: holding.id,
    // Die Profilseite zeigt weder Notiz noch Buchende.
    note: null,
    recordedBy: null,
    gameCopyId: holding.gameCopyId,
    boardGameId: holding.gameCopy.boardGame.id,
    boardGameTitle: holding.gameCopy.boardGame.title,
    boardGameSlug: holding.gameCopy.boardGame.slug,
    boardGameImageUrl: holding.gameCopy.boardGame.imageUrl,
    startedAt: holding.startedAt,
    locationChain: "",
    condition: holding.gameCopy.condition,
    ruleBookLanguages: holding.gameCopy.ruleBookLanguages,
    inventoryNumber: holding.gameCopy.inventoryNumber,
    isUnconfirmed: !holding.confirmedAt,
  }));
}
