import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { buildAdminBoardGameRows } = await import("./admin-bestand-rows");

const boardGame = {
  id: "bg-1",
  slug: "wingspan",
  title: "Wingspan",
  alternateNames: [],
  contributors: [],
  tags: [],
  eans: [],
  traits: [],
};

function copy(holding: Record<string, unknown>) {
  return {
    id: "copy-1",
    status: "ACTIVE",
    lastCheckedAt: null,
    acquiredOn: null,
    valueCents: null,
    ruleBookLanguages: [],
    version: null,
    boardGame,
    disputes: [],
    holdings: [
      {
        endedAt: null,
        confirmedAt: new Date(),
        unitId: null,
        unit: null,
        vereinsmitgliedId: null,
        vereinsmitglied: null,
        ...holding,
      },
    ],
  };
}

beforeEach(() => {
  prismaMock.storageUnit.findMany.mockResolvedValue([
    {
      id: "unit-1",
      label: "Regal 2",
      parentUnitId: null,
      keeperMeepleId: "mp-1",
    },
  ] as never);
  prismaMock.meeple.findMany.mockImplementation(((args: {
    select: Record<string, unknown>;
  }) =>
    Promise.resolve(
      "member" in args.select
        ? [
            {
              id: "mp-1",
              displayName: "Würfelkönigin",
              member: {
                email: "anna@example.org",
                slug: "anna",
                firstName: "Anna",
                lastName: "Muster",
              },
            },
          ]
        : [{ id: "mp-1", displayName: "Würfelkönigin" }],
    )) as never);
});

describe("buildAdminBoardGameRows: Namen (#854, #899)", () => {
  it("shows a unit keeper with the real member name plus nickname", async () => {
    prismaMock.gameCopy.findMany.mockResolvedValue([
      copy({ unitId: "unit-1", unit: { code: "R2" } }),
    ] as never);

    const [row] = await buildAdminBoardGameRows({ nameWithNickname: true });

    expect(row?.responsibleName).toBe("Anna Muster (Würfelkönigin)");
    expect(row?.locationChain).toBe(
      "bei Anna Muster (Würfelkönigin) → Regal 2",
    );
  });

  it("keeps the Meeple nickname for a unit keeper by default (Ansicht)", async () => {
    prismaMock.gameCopy.findMany.mockResolvedValue([
      copy({ unitId: "unit-1", unit: { code: "R2" } }),
    ] as never);

    const [row] = await buildAdminBoardGameRows();

    expect(row?.locationChain).toBe("bei Würfelkönigin → Regal 2");
  });

  it("shows a directly holding member with the real name plus nickname", async () => {
    prismaMock.gameCopy.findMany.mockResolvedValue([
      copy({
        vereinsmitgliedId: "m-1",
        vereinsmitglied: {
          id: "m-1",
          firstName: "Ben",
          lastName: "Beispiel",
          email: null,
          meeple: { id: "mp-2", displayName: "Benni", neonAuthUserId: null },
        },
      }),
    ] as never);

    const [row] = await buildAdminBoardGameRows({ nameWithNickname: true });

    expect(row?.locationChain).toBe("bei Ben Beispiel (Benni)");
  });

  it("adds the extra where condition to the query (#905)", async () => {
    prismaMock.gameCopy.findMany.mockResolvedValue([]);

    await buildAdminBoardGameRows({ extraWhere: { id: { in: ["copy-1"] } } });

    expect(prismaMock.gameCopy.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          AND: [
            { AND: [{ status: { not: "DEINVENTARISED" } }] },
            { id: { in: ["copy-1"] } },
          ],
        },
      }),
    );
  });
});
