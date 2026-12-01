import { beforeEach, describe, expect, it } from "vitest";
import { prismaMock, prismaTxMock } from "@/lib/__mocks__/prisma";
import { moveTitleReferences } from "./board-game-merge-relations";

const IDS = { survivorId: "z", droppedId: "q" };

/** Wann ein Mock zuerst aufgerufen wurde — für Reihenfolge-Prüfungen. */
function firstCall(fn: unknown) {
  return (fn as { mock: { invocationCallOrder: number[] } }).mock
    .invocationCallOrder[0];
}

beforeEach(() => {
  for (const model of [
    "boardGameVersion",
    "privateGameCollectionEntry",
    "privateEventLoan",
    "explainerGame",
    "gameWantToPlay",
    "boardGameContributor",
    "boardGameTag",
    "gameCollection",
    "boardGameAlternateName",
  ] as const) {
    (
      prismaMock[model].findMany as { mockResolvedValue: (v: unknown) => void }
    ).mockResolvedValue([]);
  }
});

describe("moveTitleReferences (#891)", () => {
  it("moves the versioned copies to the survivor's version before deleting the duplicate", async () => {
    prismaMock.boardGameVersion.findMany
      .mockResolvedValueOnce([{ id: "v-q", bggVersionId: 7 }] as never)
      .mockResolvedValueOnce([{ id: "v-z", bggVersionId: 7 }] as never);

    await moveTitleReferences(prismaTxMock, IDS);

    const move = { where: { versionId: "v-q" }, data: { versionId: "v-z" } };
    expect(prismaMock.gameCopy.updateMany).toHaveBeenCalledWith(move);
    expect(
      prismaMock.privateGameCollectionEntry.updateMany,
    ).toHaveBeenCalledWith(move);
    expect(firstCall(prismaMock.gameCopy.updateMany)).toBeLessThan(
      firstCall(prismaMock.boardGameVersion.delete),
    );
    expect(prismaMock.boardGameVersion.updateMany).toHaveBeenCalledWith({
      where: { boardGameId: "q" },
      data: { boardGameId: "z" },
    });
  });

  it("keeps one collection entry per meeple and moves its event loans first", async () => {
    prismaMock.privateGameCollectionEntry.findMany
      .mockResolvedValueOnce([
        { id: "e-q", meepleId: "m", privateInventoryNumber: 12 },
        { id: "e-q2", meepleId: "n", privateInventoryNumber: 13 },
      ] as never)
      .mockResolvedValueOnce([{ id: "e-z", meepleId: "m" }] as never);

    const dropped = await moveTitleReferences(prismaTxMock, IDS);

    expect(dropped).toEqual([12]);
    expect(prismaMock.eventLoan.updateMany).toHaveBeenCalledWith({
      where: { privateEntryId: "e-q" },
      data: { privateEntryId: "e-z" },
    });
    expect(
      prismaMock.privateGameCollectionEntry.deleteMany,
    ).toHaveBeenCalledWith({ where: { id: { in: ["e-q"] } } });
    expect(firstCall(prismaMock.eventLoan.updateMany)).toBeLessThan(
      firstCall(prismaMock.privateGameCollectionEntry.deleteMany),
    );
  });

  it.each([
    ["the dropped loan is issued", "LOANED", "OFFERED", "pl-z"],
    ["neither is issued", "OFFERED", "OFFERED", "pl-q"],
    ["both are issued", "LOANED", "LOANED", "pl-q"],
  ])(
    "resolves a doubled private event loan when %s",
    async (_label, droppedStatus, survivorStatus, deleted) => {
      prismaMock.privateEventLoan.findMany
        .mockResolvedValueOnce([
          {
            id: "pl-q",
            eventId: "e",
            ownerMeepleId: "m",
            status: droppedStatus,
          },
        ] as never)
        .mockResolvedValueOnce([
          {
            id: "pl-z",
            eventId: "e",
            ownerMeepleId: "m",
            status: survivorStatus,
          },
        ] as never);

      await moveTitleReferences(prismaTxMock, IDS);

      expect(prismaMock.privateEventLoan.deleteMany).toHaveBeenCalledWith({
        where: { id: { in: [deleted] } },
      });
    },
  );

  it("keeps one explainer entry per meeple with the higher level", async () => {
    prismaMock.explainerGame.findMany
      .mockResolvedValueOnce([
        { id: "x-q", meepleId: "m", level: "BY_HEART" },
      ] as never)
      .mockResolvedValueOnce([
        { id: "x-z", meepleId: "m", level: "WITH_MANUAL" },
      ] as never);

    await moveTitleReferences(prismaTxMock, IDS);

    expect(prismaMock.explainerGame.update).toHaveBeenCalledWith({
      where: { id: "x-z" },
      data: { level: "BY_HEART" },
    });
    expect(prismaMock.explainerGame.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["x-q"] } },
    });
  });

  it("drops doubled want-to-play marks, contributors and tags", async () => {
    prismaMock.gameWantToPlay.findMany.mockResolvedValue([
      { meepleId: "m" },
    ] as never);
    prismaMock.boardGameContributor.findMany.mockResolvedValue([
      { contributorId: "c", role: "AUTHOR" },
    ] as never);
    prismaMock.boardGameTag.findMany.mockResolvedValue([
      { tagId: "t" },
    ] as never);

    await moveTitleReferences(prismaTxMock, IDS);

    expect(prismaMock.gameWantToPlay.deleteMany).toHaveBeenCalledWith({
      where: { boardGameId: "q", meepleId: { in: ["m"] } },
    });
    expect(prismaMock.boardGameContributor.deleteMany).toHaveBeenCalledWith({
      where: { boardGameId: "q", OR: [{ contributorId: "c", role: "AUTHOR" }] },
    });
    expect(prismaMock.boardGameTag.deleteMany).toHaveBeenCalledWith({
      where: { boardGameId: "q", tagId: { in: ["t"] } },
    });
  });

  it("re-links collections without self-references and duplicates", async () => {
    prismaMock.gameCollection.findMany.mockResolvedValue([
      { baseGameId: "z", expansionId: "q" },
      { baseGameId: "q", expansionId: "exp" },
    ] as never);

    await moveTitleReferences(prismaTxMock, IDS);

    expect(prismaMock.gameCollection.createMany).toHaveBeenCalledWith({
      data: [{ baseGameId: "z", expansionId: "exp" }],
      skipDuplicates: true,
    });
  });

  it("drops alternate names the survivor already has", async () => {
    prismaMock.boardGameAlternateName.findMany
      .mockResolvedValueOnce([{ id: "a-z", name: "Carcassonne" }] as never)
      .mockResolvedValueOnce([{ id: "a-q", name: " carcassonne" }] as never);

    await moveTitleReferences(prismaTxMock, IDS);

    expect(prismaMock.boardGameAlternateName.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["a-q"] } },
    });
  });

  it("moves every reference without a conflict rule", async () => {
    await moveTitleReferences(prismaTxMock, IDS);

    const move = { where: { boardGameId: "q" }, data: { boardGameId: "z" } };
    for (const model of [
      "gameCopy",
      "eventLoan",
      "lfgPost",
      "sparePartListing",
      "marketListing",
      "boardGameEan",
      "boardGameAlternateName",
      "privateGameCollectionEntry",
      "privateEventLoan",
      "explainerGame",
      "gameWantToPlay",
      "boardGameContributor",
      "boardGameTag",
    ] as const) {
      expect(prismaMock[model].updateMany).toHaveBeenCalledWith(move);
    }
  });
});
