import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
const requireActionPermissionMock = vi.fn();
vi.mock("@/lib/auth/action-guards", () => ({
  requireActionPermission: (...args: unknown[]) =>
    requireActionPermissionMock(...args),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ unstable_rethrow: vi.fn() }));

const issueMock = vi.fn();
const returnMock = vi.fn();
vi.mock("@/lib/events/event-loans", async () => {
  class EventLoanConflictError extends Error {
    constructor(readonly open: unknown) {
      super("conflict");
    }
  }
  return {
    EventLoanConflictError,
    issueEventLoan: (...args: unknown[]) => issueMock(...args),
    returnEventLoan: (...args: unknown[]) => returnMock(...args),
  };
});
const resolveMock = vi.fn();
const candidatesMock = vi.fn();
const openLoansMock = vi.fn();
vi.mock("@/lib/events/event-loans-lookup", () => ({
  resolveEventLoanCode: (...args: unknown[]) => resolveMock(...args),
  findIssueCandidates: (...args: unknown[]) => candidatesMock(...args),
  findOpenLoansForTitle: (...args: unknown[]) => openLoansMock(...args),
}));
const moveMock = vi.fn();
const previewMock = vi.fn();
vi.mock("@/lib/events/event-unit-relocation", () => ({
  moveDirectEventGamesToUnsortiert: (...args: unknown[]) => moveMock(...args),
  previewDirectEventGamesMove: (...args: unknown[]) => previewMock(...args),
}));

const issuePrivateMock = vi.fn();
const returnPrivateMock = vi.fn();
vi.mock("@/lib/ludothek/private-event-loans", () => ({
  issuePrivateLoan: (...args: unknown[]) => issuePrivateMock(...args),
  returnPrivateLoan: (...args: unknown[]) => returnPrivateMock(...args),
}));

const actions = await import("./event-loan-actions");
const { EventLoanConflictError } = await import("@/lib/events/event-loans");

const TITLE = { id: "bg-1", title: "Catan", imageUrl: null };

beforeEach(() => {
  vi.clearAllMocks();
  requireActionPermissionMock.mockResolvedValue({ meeple: { id: "meeple-1" } });
  prismaMock.boardGame.findUniqueOrThrow.mockResolvedValue(TITLE as never);
});

describe("event loan actions (#721)", () => {
  it("require event:games, durable or via helper role (#739)", async () => {
    resolveMock.mockResolvedValue({ kind: "unknown" });
    await actions.resolveEventLoanCodeAction("x");
    expect(requireActionPermissionMock).toHaveBeenCalledWith("event:games", {
      eventRole: { eventId: undefined },
      eventOperate: { eventId: undefined },
    });
  });

  it("issues a loan and returns the title for the success message", async () => {
    issueMock.mockResolvedValue({ boardGameId: "bg-1" });

    expect(
      await actions.issueEventLoanAction("event-1", { gameCopyId: "c1" }),
    ).toEqual({ success: true, title: TITLE });
    expect(issueMock).toHaveBeenCalledWith({
      eventId: "event-1",
      target: { gameCopyId: "c1" },
      actorMeepleId: "meeple-1",
      onConflict: undefined,
    });
  });

  it("returns a conflict as structured data, not as error text", async () => {
    const open = { loanId: "l1", issuedAt: new Date(), issuedByName: "Lea" };
    issueMock.mockRejectedValue(new EventLoanConflictError(open));
    prismaMock.gameCopy.findUnique.mockResolvedValue({
      boardGameId: "bg-1",
    } as never);

    expect(
      await actions.issueEventLoanAction("event-1", { gameCopyId: "c1" }),
    ).toEqual({ conflict: open, boardGameId: "bg-1" });
  });

  it("returns other failures as an error result", async () => {
    issueMock.mockRejectedValue(new Error("boom"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(
      await actions.issueEventLoanAction("event-1", { gameCopyId: "c1" }),
    ).toEqual({ error: "Unbekannter Fehler." });
  });

  it("returns a loan and reports the title", async () => {
    returnMock.mockResolvedValue({ boardGameId: "bg-1" });

    expect(
      await actions.returnEventLoanAction("event-1", { gameCopyId: "c1" }),
    ).toEqual({ success: true, title: TITLE });
  });

  it("passes lookups through toResult", async () => {
    candidatesMock.mockResolvedValue([]);
    openLoansMock.mockResolvedValue([]);

    expect(
      await actions.findIssueCandidatesAction("event-1", "bg-1", true),
    ).toEqual({ success: true, value: [] });
    expect(candidatesMock).toHaveBeenCalledWith("event-1", "bg-1", {
      privateOnly: true,
    });
    expect(
      await actions.findOpenLoansForTitleAction("event-1", "bg-1"),
    ).toEqual({ success: true, value: [] });
  });
});

describe("event unit relocation actions (#718)", () => {
  it("moves with the acting meeple", async () => {
    moveMock.mockResolvedValue({ moved: 3, skippedOnLoan: [] });

    expect(
      await actions.moveDirectEventGamesToUnsortiertAction("event-1"),
    ).toEqual({ success: true, value: { moved: 3, skippedOnLoan: [] } });
    expect(moveMock).toHaveBeenCalledWith({
      eventId: "event-1",
      actorMeepleId: "meeple-1",
    });
  });

  it("returns the preview for the confirmation dialog", async () => {
    previewMock.mockResolvedValue({ movableCount: 2, skippedOnLoan: [] });

    expect(await actions.previewMoveDirectEventGames("event-1")).toEqual({
      success: true,
      value: { movableCount: 2, skippedOnLoan: [] },
    });
  });
});

describe("private loan actions (#122)", () => {
  it("issue requires event:games and books on the acting meeple", async () => {
    issuePrivateMock.mockResolvedValue({ success: true });
    const result = await actions.issuePrivateLoanAction("loan-1");
    expect(requireActionPermissionMock).toHaveBeenCalledWith("event:games", {
      eventRole: { eventId: undefined },
      eventOperate: { eventId: undefined },
    });
    expect(issuePrivateMock).toHaveBeenCalledWith("loan-1", "meeple-1");
    expect(result).toEqual({ success: true });
  });

  it("surfaces a domain error", async () => {
    issuePrivateMock.mockResolvedValue({ error: "nicht angeboten" });
    expect(await actions.issuePrivateLoanAction("loan-1")).toEqual({
      error: "nicht angeboten",
    });
  });

  it("return requires event:games", async () => {
    returnPrivateMock.mockResolvedValue({ success: true });
    expect(await actions.returnPrivateLoanAction("loan-1")).toEqual({
      success: true,
    });
    expect(requireActionPermissionMock).toHaveBeenCalledWith("event:games", {
      eventRole: { eventId: undefined },
      eventOperate: { eventId: undefined },
    });
  });
});
