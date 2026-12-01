import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";
import { formatValueCents } from "./game-copy-acquisition";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const requireGamesManagePermissionMock = vi.fn();

const buildAdminBoardGameRowsMock = vi.fn();
vi.mock("@/lib/ludothek/admin-bestand-rows", () => ({
  buildAdminBoardGameRows: (...args: unknown[]) =>
    buildAdminBoardGameRowsMock(...args),
}));
vi.mock("@/lib/auth/action-guards", async () =>
  (await import("@/lib/__mocks__/action-guards")).actionGuardsFrom((...args) =>
    requireGamesManagePermissionMock(...args),
  ),
);

const { exportBestandCsv } = await import("./bestand-csv");

function adminRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "copy-1",
    inventoryNumber: 42,
    title: "Wingspan",
    lastCheckedAt: "01.10.2026",
    locationChain: "bei Anna → Regal 2",
    responsibleName: "Anna Muster",
    valueCents: 4999,
    ...overrides,
  };
}

function copyDetails(overrides: Record<string, unknown> = {}) {
  return {
    id: "copy-1",
    lastCheckedAt: new Date("2026-10-01T12:00:00Z"),
    checks: [{ note: "Eine Karte fehlt" }],
    holdings: [],
    ...overrides,
  };
}

beforeEach(() => {
  requireGamesManagePermissionMock.mockReset();
  buildAdminBoardGameRowsMock.mockReset();
  requireGamesManagePermissionMock.mockResolvedValue({ id: "user-1" });
  prismaMock.gameCopy.findMany.mockResolvedValue([]);
});

describe("exportBestandCsv without games:manage permission", () => {
  it("returns an error and never queries", async () => {
    requireGamesManagePermissionMock.mockResolvedValue(null);

    const result = await exportBestandCsv("all");

    expect(result).toEqual({
      error: "Keine Berechtigung für den Bestands-Export.",
    });
    expect(buildAdminBoardGameRowsMock).not.toHaveBeenCalled();
  });
});

describe("exportBestandCsv scope: filtered", () => {
  it("re-queries exactly the given copies, deinventarised included", async () => {
    buildAdminBoardGameRowsMock.mockResolvedValue([]);

    const result = await exportBestandCsv("filtered", ["copy-1", "copy-2"]);

    expect(buildAdminBoardGameRowsMock).toHaveBeenCalledWith({
      showDeinventarised: true,
      copyIds: ["copy-1", "copy-2"],
      nameWithNickname: true,
    });
    expect(result).toMatchObject({ filename: "bestand-gefiltert.csv" });
  });
});

describe("exportBestandCsv row details (#899)", () => {
  it("fills loan columns for an open loan and the last storage date", async () => {
    buildAdminBoardGameRowsMock.mockResolvedValue([adminRow()]);
    prismaMock.gameCopy.findMany.mockResolvedValue([
      copyDetails({
        holdings: [
          {
            endedAt: null,
            unitId: null,
            vereinsmitgliedId: "m-1",
            origin: "LOAN",
            startedAt: new Date("2026-11-20T12:00:00Z"),
          },
          {
            endedAt: new Date("2026-11-20T12:00:00Z"),
            unitId: "unit-1",
            vereinsmitgliedId: null,
            origin: "RETURN",
            startedAt: new Date("2026-09-03T12:00:00Z"),
          },
        ],
      }),
    ] as never);

    const result = await exportBestandCsv("all");

    expect(result.csv?.split("\r\n")[1]).toBe(
      `42;Wingspan;01.10.2026;Eine Karte fehlt;bei Anna → Regal 2;Anna Muster;20.11.2026;${formatValueCents(4999)};03.09.2026`,
    );
  });

  it("leaves loan columns empty when a person only holds it for passing on", async () => {
    buildAdminBoardGameRowsMock.mockResolvedValue([
      adminRow({
        valueCents: null,
        inventoryNumber: null,
        lastCheckedAt: null,
      }),
    ]);
    prismaMock.gameCopy.findMany.mockResolvedValue([
      copyDetails({
        lastCheckedAt: null,
        checks: [],
        holdings: [
          {
            endedAt: null,
            unitId: null,
            vereinsmitgliedId: "m-1",
            origin: "RETURN",
            startedAt: new Date("2026-11-20T12:00:00Z"),
          },
        ],
      }),
    ] as never);

    const result = await exportBestandCsv("all");

    expect(result.csv?.split("\r\n")[1]).toBe(
      ";Wingspan;;;bei Anna → Regal 2;;;;",
    );
  });
});

describe("exportBestandCsv scope: all", () => {
  it("fetches rows without deinventarised copies", async () => {
    buildAdminBoardGameRowsMock.mockResolvedValue([]);

    const result = await exportBestandCsv("all");

    expect(buildAdminBoardGameRowsMock).toHaveBeenCalledWith({
      showDeinventarised: false,
      nameWithNickname: true,
    });
    expect(result).toMatchObject({ filename: "bestand-vollstaendig.csv" });
  });
});

describe("exportBestandCsv scope: all-with-deinventarised", () => {
  it("fetches rows including deinventarised copies", async () => {
    buildAdminBoardGameRowsMock.mockResolvedValue([]);

    const result = await exportBestandCsv("all-with-deinventarised");

    expect(buildAdminBoardGameRowsMock).toHaveBeenCalledWith({
      showDeinventarised: true,
      nameWithNickname: true,
    });
    expect(result).toMatchObject({
      filename: "bestand-mit-deinventarisierten.csv",
    });
  });
});
