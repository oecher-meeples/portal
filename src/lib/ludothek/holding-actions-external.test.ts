import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const requireMeeplePermissionMock = vi.fn();
const getMembershipStateMock = vi.fn();
const ensureMeepleMock = vi.fn();
vi.mock("@/lib/members/meeples", async () => {
  const actual = await vi.importActual<typeof import("@/lib/members/meeples")>(
    "@/lib/members/meeples",
  );
  return {
    ...actual,
    getMembershipState: getMembershipStateMock,
    ensureMeeple: ensureMeepleMock,
  };
});
vi.mock("@/lib/auth/server", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/auth/action-guards", async () => {
  const guards = await import("@/lib/__mocks__/action-guards");
  return guards.actionGuardsFrom(
    guards.holdingActorResolver({
      actingMeeple: (...args) => requireMeeplePermissionMock(...args),
      gamesManager: () => requireGamesManagePermissionMock(),
      findMember: (args) => memberFindUniqueMock(args),
      membershipState: () => getMembershipStateMock(),
    }),
  );
});

const requireGamesManagePermissionMock = vi.fn();

const gameCopyFindUniqueMock = vi.fn();
const memberFindUniqueMock = vi.fn();
const memberFindManyMock = vi.fn();
vi.mock("@/lib/utils/prisma", () => ({
  prisma: {
    gameCopy: {
      findUnique: (...args: unknown[]) => gameCopyFindUniqueMock(...args),
    },
    member: {
      findUnique: (...args: unknown[]) => memberFindUniqueMock(...args),
      findMany: (...args: unknown[]) => memberFindManyMock(...args),
    },
  },
}));

const borrowGameMock = vi.fn();
vi.mock("@/lib/ludothek/holdings", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/ludothek/holdings")
  >("@/lib/ludothek/holdings");
  return {
    ...actual,
    borrowGame: (...args: unknown[]) => borrowGameMock(...args),
  };
});

const handOverToExternalMock = vi.fn();
vi.mock("@/lib/ludothek/holdings-external", () => ({
  handOverToExternal: (...args: unknown[]) => handOverToExternalMock(...args),
}));

const findAnonymerMeepleMemberMock = vi.fn();
vi.mock("@/lib/ludothek/anonymer-meeple", () => ({
  ANONYMER_MEEPLE_NAME: "Anonymer Meeple",
  findAnonymerMeepleMember: (...args: unknown[]) =>
    findAnonymerMeepleMemberMock(...args),
}));

const { scanHandOverToExternal, scanLendToMember, scanListMembers } =
  await import("./holding-actions-external");

const SELF = { id: "meeple-self", anonymizedAt: null };
const OWN_MEMBER = { id: "member-self" };

beforeEach(() => {
  vi.clearAllMocks();
  requireMeeplePermissionMock.mockResolvedValue(SELF);
  getMembershipStateMock.mockReturnValue("registriert");
  memberFindUniqueMock.mockResolvedValue(OWN_MEMBER);
  gameCopyFindUniqueMock.mockResolvedValue({
    boardGame: { slug: "arche-nova" },
  });
  handOverToExternalMock.mockResolvedValue({ id: "holding-new" });
  borrowGameMock.mockResolvedValue({ id: "holding-new" });
});

describe("scanHandOverToExternal (#333b, self-service)", () => {
  it("hands over to the collective account, resolved via findAnonymerMeepleMember", async () => {
    findAnonymerMeepleMemberMock.mockResolvedValue({
      id: "member-anonym",
      meepleId: "meeple-anonym",
    });

    const result = await scanHandOverToExternal("game-1", "Erika Musterfrau");

    expect(result).toEqual({ success: true, value: { id: "holding-new" } });
    expect(handOverToExternalMock).toHaveBeenCalledWith({
      gameCopyId: "game-1",
      externalName: "Erika Musterfrau",
      anonymerMeepleVereinsmitgliedId: "member-anonym",
      recordedByMeepleId: "meeple-self",
    });
  });

  it("surfaces a missing collective account instead of a silent 500", async () => {
    findAnonymerMeepleMemberMock.mockResolvedValue(null);

    const result = await scanHandOverToExternal("game-1", "Erika Musterfrau");

    expect(result).toEqual({
      error: expect.stringContaining("Sammelkonto"),
    });
    expect(handOverToExternalMock).not.toHaveBeenCalled();
  });
});

describe("scanLendToMember (#849, games:manage)", () => {
  it("rejects without games:manage", async () => {
    requireGamesManagePermissionMock.mockResolvedValue(null);

    const result = await scanLendToMember("game-1", "member-x");

    expect(result).toEqual({ error: "Keine Berechtigung." });
    expect(borrowGameMock).not.toHaveBeenCalled();
  });

  it("lends to the given Member, not isSelf", async () => {
    requireGamesManagePermissionMock.mockResolvedValue({ id: "user-1" });
    ensureMeepleMock.mockResolvedValue({ id: "meeple-warden" });

    const result = await scanLendToMember("game-1", "member-x");

    expect(result).toEqual({ success: true, value: { id: "holding-new" } });
    expect(borrowGameMock).toHaveBeenCalledWith({
      gameCopyId: "game-1",
      vereinsmitgliedId: "member-x",
      recordedByMeepleId: "meeple-warden",
      isSelf: false,
    });
  });
});

describe("scanListMembers (#849, games:manage)", () => {
  it("returns an empty list without games:manage", async () => {
    requireGamesManagePermissionMock.mockResolvedValue(null);

    expect(await scanListMembers()).toEqual([]);
    expect(memberFindManyMock).not.toHaveBeenCalled();
  });

  it("leaves out the collective account", async () => {
    requireGamesManagePermissionMock.mockResolvedValue({ id: "user-1" });
    memberFindManyMock.mockResolvedValue([
      {
        id: "member-anonym",
        firstName: null,
        lastName: null,
        email: "anonym@example.invalid",
        meeple: { displayName: "Anonymer Meeple" },
      },
      {
        id: "member-erika",
        firstName: "Erika",
        lastName: "Musterfrau",
        email: "erika@example.com",
        meeple: null,
      },
    ]);

    const result = await scanListMembers();

    expect(result).toEqual([
      {
        id: "member-erika",
        displayName: "Erika Musterfrau",
        nickname: null,
        hasAccount: false,
      },
    ]);
  });

  it("excludes an ausgetreten member and the collective account (#405)", async () => {
    requireGamesManagePermissionMock.mockResolvedValue({ id: "user-1" });
    memberFindManyMock.mockResolvedValue([
      {
        id: "member-active",
        firstName: "Erika",
        lastName: "Musterfrau",
        email: "erika@example.com",
        meepleId: "m1",
        resignedAt: null,
        membershipEndsAt: null,
        meeple: { displayName: "Erika", anonymizedAt: null },
      },
      {
        id: "member-ausgetreten",
        firstName: "Max",
        lastName: "Mustermann",
        email: "max@example.com",
        meepleId: "m2",
        resignedAt: new Date("2020-01-01"),
        membershipEndsAt: new Date("2020-12-31"),
        meeple: { displayName: "Max", anonymizedAt: null },
      },
      {
        id: "member-anonym",
        firstName: null,
        lastName: null,
        email: "anonym@example.invalid",
        meepleId: "m3",
        resignedAt: new Date("2019-01-01"),
        membershipEndsAt: new Date("2019-12-31"),
        meeple: { displayName: "Anonymer Meeple", anonymizedAt: null },
      },
    ]);

    const result = await scanListMembers();

    expect(result).toEqual([
      {
        id: "member-active",
        displayName: "Erika Musterfrau",
        nickname: "Erika",
        hasAccount: false,
      },
    ]);
  });

  it("adds the differing meeple name and the portal-access flag (#878)", async () => {
    requireGamesManagePermissionMock.mockResolvedValue({ id: "user-1" });
    memberFindManyMock.mockResolvedValue([
      {
        id: "member-login",
        firstName: "Erika",
        lastName: "Musterfrau",
        email: "erika@example.com",
        meepleId: "m1",
        resignedAt: null,
        membershipEndsAt: null,
        meeple: {
          displayName: "Würfelkönigin",
          anonymizedAt: null,
          neonAuthUserId: "auth-1",
        },
      },
      {
        id: "member-same",
        firstName: "Max",
        lastName: "Mustermann",
        email: "max@example.com",
        meepleId: "m2",
        resignedAt: null,
        membershipEndsAt: null,
        meeple: {
          displayName: "Max Mustermann",
          anonymizedAt: null,
          neonAuthUserId: null,
        },
      },
    ]);

    const result = await scanListMembers();

    expect(result).toEqual([
      {
        id: "member-login",
        displayName: "Erika Musterfrau",
        nickname: "Würfelkönigin",
        hasAccount: true,
      },
      {
        id: "member-same",
        displayName: "Max Mustermann",
        nickname: null,
        hasAccount: false,
      },
    ]);
  });
});
