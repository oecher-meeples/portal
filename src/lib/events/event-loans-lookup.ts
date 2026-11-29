import { prisma } from "@/lib/utils/prisma";
import { parseScannedCode } from "@/lib/inventory/codes";
import { eanWhere } from "@/lib/ludothek/board-game-eans";
import {
  formatPrivateInventoryNumber,
  parsePrivateInventoryNumber,
} from "@/lib/ludothek/private-inventory-number";
import { getPresentGameCopyIds } from "@/lib/events/guest-area";

export type EventLoanCode =
  | { kind: "copy"; gameCopyId: string; boardGameId: string }
  | { kind: "private"; privateEntryId: string; boardGameId: string }
  | { kind: "title"; boardGameId: string }
  | { kind: "unknown" };

const UNKNOWN: EventLoanCode = { kind: "unknown" };

async function findCopyByInventoryNumber(
  inventoryNumber: number,
): Promise<EventLoanCode> {
  const copy = await prisma.gameCopy.findUnique({
    where: { inventoryNumber },
    select: { id: true, boardGameId: true },
  });
  return copy
    ? { kind: "copy", gameCopyId: copy.id, boardGameId: copy.boardGameId }
    : UNKNOWN;
}

/**
 * Gescannter oder getippter Code → Exemplar, privates Exemplar oder Titel
 * (#721): Short-ID/Inventarnummer, `pinv-<Nr>`, EAN. Titelsuche per Name
 * läuft über die `IdCombobox` und liefert direkt eine `boardGameId`.
 */
export async function resolveEventLoanCode(
  raw: string,
): Promise<EventLoanCode> {
  const privateNumber = parsePrivateInventoryNumber(raw);
  if (privateNumber !== null) {
    const entry = await prisma.privateGameCollectionEntry.findUnique({
      where: { privateInventoryNumber: privateNumber },
      select: { id: true, boardGameId: true },
    });
    return entry
      ? {
          kind: "private",
          privateEntryId: entry.id,
          boardGameId: entry.boardGameId,
        }
      : UNKNOWN;
  }

  const parsed = parseScannedCode(raw);
  if (parsed.kind === "copy") {
    return findCopyByInventoryNumber(parsed.inventoryNumber);
  }
  if (parsed.kind === "ean") {
    const game = await prisma.boardGame.findFirst({
      where: eanWhere(parsed.value),
      select: { id: true },
    });
    return game ? { kind: "title", boardGameId: game.id } : UNKNOWN;
  }
  if (parsed.kind === "unknown" && /^\d{1,7}$/.test(parsed.value)) {
    return findCopyByInventoryNumber(Number(parsed.value));
  }
  return UNKNOWN;
}

export type IssueCandidate =
  | { kind: "club"; gameCopyId: string; inventoryNumber: number | null }
  | {
      kind: "private";
      privateEntryId: string;
      ownerName: string;
      inventoryLabel: string;
    };

/**
 * Wer kann diesen Titel gerade herausgeben (#721)? Freie Vereinsexemplare im
 * Raum (ohne offene Leihe) und freigegebene private Exemplare ohne offene
 * Leihe. `privateOnly` für die Eigentümer-Auswahl im Konfliktdialog.
 */
export async function findIssueCandidates(
  eventId: string,
  boardGameId: string,
  { privateOnly = false }: { privateOnly?: boolean } = {},
): Promise<IssueCandidate[]> {
  const candidates: IssueCandidate[] = [];

  if (!privateOnly) {
    const present = await getPresentGameCopyIds(eventId);
    const copies = await prisma.gameCopy.findMany({
      where: { boardGameId, status: "ACTIVE", id: { in: [...present] } },
      select: { id: true, inventoryNumber: true },
      orderBy: { inventoryNumber: "asc" },
    });
    const loaned = new Set(
      (
        await prisma.eventLoan.findMany({
          where: {
            returnedAt: null,
            gameCopyId: { in: copies.map((c) => c.id) },
          },
          select: { gameCopyId: true },
        })
      ).map((l) => l.gameCopyId),
    );
    for (const copy of copies) {
      if (loaned.has(copy.id)) continue;
      candidates.push({
        kind: "club",
        gameCopyId: copy.id,
        inventoryNumber: copy.inventoryNumber,
      });
    }
  }

  const offers = await prisma.privateEventLoan.findMany({
    where: { eventId, boardGameId, status: "OFFERED" },
    select: { ownerMeepleId: true },
  });
  const entries = await prisma.privateGameCollectionEntry.findMany({
    where: {
      boardGameId,
      meepleId: { in: offers.map((o) => o.ownerMeepleId) },
      eventLoans: { none: { returnedAt: null } },
    },
    select: {
      id: true,
      privateInventoryNumber: true,
      meeple: { select: { displayName: true } },
    },
    orderBy: { privateInventoryNumber: "asc" },
  });
  for (const entry of entries) {
    candidates.push({
      kind: "private",
      privateEntryId: entry.id,
      ownerName: entry.meeple.displayName,
      inventoryLabel: formatPrivateInventoryNumber(
        entry.privateInventoryNumber,
      ),
    });
  }
  return candidates;
}

export type OpenLoanOfTitle = {
  loanId: string;
  issuedAt: Date;
  target:
    | { kind: "club"; gameCopyId: string; inventoryNumber: number | null }
    | {
        kind: "private";
        privateEntryId: string;
        ownerName: string;
        inventoryLabel: string;
      }
    | null;
};

/** Offene Leihen eines Titels — Auswahl beim „Zurücknehmen" per Titel-Scan (#721). */
export async function findOpenLoansForTitle(
  eventId: string,
  boardGameId: string,
): Promise<OpenLoanOfTitle[]> {
  const loans = await prisma.eventLoan.findMany({
    where: { eventId, boardGameId, returnedAt: null },
    orderBy: { issuedAt: "asc" },
    select: {
      id: true,
      issuedAt: true,
      gameCopy: { select: { id: true, inventoryNumber: true } },
      privateEntry: {
        select: {
          id: true,
          privateInventoryNumber: true,
          meeple: { select: { displayName: true } },
        },
      },
    },
  });
  return loans.map((loan) => ({
    loanId: loan.id,
    issuedAt: loan.issuedAt,
    target: loan.gameCopy
      ? {
          kind: "club",
          gameCopyId: loan.gameCopy.id,
          inventoryNumber: loan.gameCopy.inventoryNumber,
        }
      : loan.privateEntry
        ? {
            kind: "private",
            privateEntryId: loan.privateEntry.id,
            ownerName: loan.privateEntry.meeple.displayName,
            inventoryLabel: formatPrivateInventoryNumber(
              loan.privateEntry.privateInventoryNumber,
            ),
          }
        : null,
  }));
}

/** Titel, die gerade herausgegeben werden können — Optionen der Titelsuche (#721). */
export async function listEventLoanTitleOptions(eventId: string) {
  const [present, offers] = await Promise.all([
    getPresentGameCopyIds(eventId),
    prisma.privateEventLoan.findMany({
      where: { eventId, status: "OFFERED" },
      select: { boardGameId: true },
    }),
  ]);
  const copies = await prisma.gameCopy.findMany({
    where: { id: { in: [...present] }, status: "ACTIVE" },
    select: { boardGameId: true },
  });
  const ids = new Set([
    ...copies.map((c) => c.boardGameId),
    ...offers.map((o) => o.boardGameId),
  ]);
  const games = await prisma.boardGame.findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, title: true },
    orderBy: { title: "asc" },
  });
  return games.map((game) => ({ id: game.id, label: game.title }));
}
