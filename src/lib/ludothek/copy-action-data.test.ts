import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const getCurrentUserMock = vi.fn();
vi.mock("@/lib/auth/server", () => ({
  getCurrentUser: () => getCurrentUserMock(),
}));
const inViewMock = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  hasPermissionInCurrentView: () => inViewMock(),
}));
const actorMock = vi.fn();
vi.mock("@/lib/auth/action-guards", () => ({
  findActionActor: () => actorMock(),
}));
vi.mock("@/lib/ludothek/query", () => ({
  buildLudothekGames: async () => [
    {
      id: "copy-1",
      zustand: "ausgeliehen-verfuegbar",
      locationChain: "bei Lea",
      condition: "gut",
      ruleBookLanguages: [],
      inventoryNumber: 200,
      versionId: "version-1",
    },
  ],
}));

const eventStatesMock = vi.fn();
vi.mock("@/lib/events/copy-event-state", () => ({
  loadCopyEventStates: () => eventStatesMock(),
}));

const { loadCopyActionData } = await import("./copy-action-data");

beforeEach(() => {
  eventStatesMock.mockResolvedValue(new Map());
  getCurrentUserMock.mockResolvedValue({ id: "user-1" });
  actorMock.mockResolvedValue({ meeple: { id: "meeple-me" } });
  inViewMock.mockResolvedValue(false);
  prismaMock.gameCopy.findMany.mockResolvedValue([
    {
      id: "copy-1",
      needsCompletenessCheck: true,
      valueCents: 4500,
      acquiredOn: new Date("2026-01-02"),
      holdings: [
        {
          origin: "RETURN",
          confirmedAt: null,
          vereinsmitgliedId: "member-me",
          vereinsmitglied: { meepleId: "meeple-me" },
        },
      ],
    },
  ] as never);
});

describe("loadCopyActionData (#849)", () => {
  it("describes my own, unconfirmed pass-only copy", async () => {
    const { copies } = await loadCopyActionData(["copy-1"]);

    expect(copies[0]).toMatchObject({
      isMine: true,
      isUnconfirmed: true,
      isPassOnly: true,
      needsCheck: true,
      versionId: "version-1",
    });
  });

  it("keeps value and date away from sessions without games:manage (#615)", async () => {
    const { copies } = await loadCopyActionData(["copy-1"]);

    expect(copies[0]).toMatchObject({ valueCents: null, acquiredOn: null });
  });

  it("hands both to games:manage, so editing keeps them", async () => {
    inViewMock.mockResolvedValue(true);

    const { copies } = await loadCopyActionData(["copy-1"]);

    expect(copies[0]).toMatchObject({
      valueCents: 4500,
      acquiredOn: "2026-01-02",
    });
  });

  it("keeps event actions for sessions that only hold an event right (#1045)", async () => {
    actorMock.mockResolvedValue(null);
    const state = { eventId: "event-1", canMove: true };
    eventStatesMock.mockResolvedValue(new Map([["copy-1", state]]));

    const { copies } = await loadCopyActionData(["copy-1"]);

    expect(copies[0].event).toEqual(state);
  });

  it.each([
    ["no session", () => getCurrentUserMock.mockResolvedValue(null)],
    ["neither permission", () => actorMock.mockResolvedValue(null)],
  ])("returns nothing with %s", async (_name, arrange) => {
    arrange();

    expect((await loadCopyActionData(["copy-1"])).copies).toEqual([]);
  });
});
