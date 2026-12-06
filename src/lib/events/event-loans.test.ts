import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
const isGameInEventRoomMock = vi.fn();
vi.mock("@/lib/events/guest-area", () => ({
  isGameInEventRoom: (...args: unknown[]) => isGameInEventRoomMock(...args),
}));

const {
  issueEventLoan,
  returnAllEventLoans,
  returnEventLoan,
  EventLoanConflictError,
} = await import("./event-loans");

const EVENT = "event-1";
const ACTOR = "meeple-1";
const COPY = { gameCopyId: "copy-1" };
const PRIVATE = { privateEntryId: "entry-1" };
const ISSUED = new Date("2027-05-10T10:00:00Z");

function openLoan(overrides: Record<string, unknown> = {}) {
  return {
    id: "loan-old",
    eventId: EVENT,
    issuedAt: ISSUED,
    issuedByMeepleId: "meeple-2",
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.$transaction.mockImplementation(((
    fn: (tx: typeof prismaMock) => unknown,
  ) => fn(prismaMock)) as never);
  prismaMock.event.findUnique.mockResolvedValue({
    startsAt: new Date("2020-01-01"),
    endsAt: null,
  } as never);
  prismaMock.gameCopy.findUnique.mockResolvedValue({
    boardGameId: "bg-1",
    status: "ACTIVE",
  } as never);
  isGameInEventRoomMock.mockResolvedValue(true);
  prismaMock.eventLoan.findFirst.mockResolvedValue(null);
  prismaMock.eventLoan.create.mockResolvedValue({ id: "loan-new" } as never);
  prismaMock.privateGameCollectionEntry.findUnique.mockResolvedValue({
    boardGameId: "bg-1",
    meepleId: "owner-1",
  } as never);
  prismaMock.privateEventLoan.findUnique.mockResolvedValue({
    status: "OFFERED",
  } as never);
  prismaMock.meeple.findUnique.mockResolvedValue({
    displayName: "Lea",
  } as never);
});

describe("issueEventLoan (#721)", () => {
  it("creates a loan for a club copy in the room and flags it for a check", async () => {
    await issueEventLoan({
      eventId: EVENT,
      target: COPY,
      actorMeepleId: ACTOR,
    });

    expect(prismaMock.eventLoan.create).toHaveBeenCalledWith({
      data: {
        eventId: EVENT,
        boardGameId: "bg-1",
        issuedByMeepleId: ACTOR,
        gameCopyId: "copy-1",
      },
    });
    expect(prismaMock.gameCopy.update).toHaveBeenCalledWith({
      where: { id: "copy-1" },
      data: { needsCompletenessCheck: true },
    });
  });

  it("rejects a copy that is not in the event room", async () => {
    isGameInEventRoomMock.mockResolvedValue(false);

    await expect(
      issueEventLoan({ eventId: EVENT, target: COPY, actorMeepleId: ACTOR }),
    ).rejects.toThrow("Exemplar ist diesem Event nicht zugeordnet.");
    expect(prismaMock.eventLoan.create).not.toHaveBeenCalled();
  });

  it("rejects when the event is not running", async () => {
    prismaMock.event.findUnique.mockResolvedValue({
      startsAt: new Date("2099-01-01"),
      endsAt: null,
    } as never);

    await expect(
      issueEventLoan({ eventId: EVENT, target: COPY, actorMeepleId: ACTOR }),
    ).rejects.toThrow("laufenden Events");
  });

  it("creates a loan for an offered private copy without a completeness flag", async () => {
    await issueEventLoan({
      eventId: EVENT,
      target: PRIVATE,
      actorMeepleId: ACTOR,
    });

    expect(prismaMock.eventLoan.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ privateEntryId: "entry-1" }),
    });
    expect(prismaMock.gameCopy.update).not.toHaveBeenCalled();
  });

  it("rejects a private copy that was not offered for the event", async () => {
    prismaMock.privateEventLoan.findUnique.mockResolvedValue({
      status: "LOANED",
    } as never);

    await expect(
      issueEventLoan({ eventId: EVENT, target: PRIVATE, actorMeepleId: ACTOR }),
    ).rejects.toThrow("nicht freigegeben");
  });

  it("raises a conflict with the open loan's data", async () => {
    prismaMock.eventLoan.findFirst.mockResolvedValue(openLoan() as never);

    const error = await issueEventLoan({
      eventId: EVENT,
      target: COPY,
      actorMeepleId: ACTOR,
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(EventLoanConflictError);
    expect((error as InstanceType<typeof EventLoanConflictError>).open).toEqual(
      { loanId: "loan-old", issuedAt: ISSUED, issuedByName: "Lea" },
    );
    expect(prismaMock.eventLoan.create).not.toHaveBeenCalled();
  });

  it("close-previous ends the old loan 3 minutes after it started, then creates the new one", async () => {
    prismaMock.eventLoan.findFirst.mockResolvedValue(openLoan() as never);

    await issueEventLoan({
      eventId: EVENT,
      target: COPY,
      actorMeepleId: ACTOR,
      onConflict: "close-previous",
    });

    expect(prismaMock.eventLoan.update).toHaveBeenCalledWith({
      where: { id: "loan-old" },
      data: {
        returnedAt: new Date("2027-05-10T10:03:00Z"),
        returnedByMeepleId: ACTOR,
      },
    });
    expect(prismaMock.eventLoan.create).toHaveBeenCalled();
  });

  it("delete-previous removes the old loan, then creates the new one", async () => {
    prismaMock.eventLoan.findFirst.mockResolvedValue(openLoan() as never);

    await issueEventLoan({
      eventId: EVENT,
      target: COPY,
      actorMeepleId: ACTOR,
      onConflict: "delete-previous",
    });

    expect(prismaMock.eventLoan.delete).toHaveBeenCalledWith({
      where: { id: "loan-old" },
    });
    expect(prismaMock.eventLoan.create).toHaveBeenCalled();
  });
});

describe("returnEventLoan (#721)", () => {
  it("closes the open loan of the copy", async () => {
    prismaMock.eventLoan.findFirst.mockResolvedValue(openLoan() as never);
    prismaMock.eventLoan.update.mockResolvedValue({ id: "loan-old" } as never);

    await returnEventLoan({
      eventId: EVENT,
      target: COPY,
      actorMeepleId: ACTOR,
    });

    expect(prismaMock.eventLoan.update).toHaveBeenCalledWith({
      where: { id: "loan-old" },
      data: { returnedAt: expect.any(Date), returnedByMeepleId: ACTOR },
    });
  });

  it("rejects a copy that is not on loan", async () => {
    await expect(
      returnEventLoan({ eventId: EVENT, target: COPY, actorMeepleId: ACTOR }),
    ).rejects.toThrow("Exemplar ist nicht verliehen.");
  });
});

describe("returnAllEventLoans", () => {
  it("closes every open loan of the event", async () => {
    prismaMock.eventLoan.updateMany.mockResolvedValue({ count: 3 } as never);

    expect(
      await returnAllEventLoans({ eventId: EVENT, actorMeepleId: ACTOR }),
    ).toEqual({ count: 3 });
    expect(prismaMock.eventLoan.updateMany).toHaveBeenCalledWith({
      where: { eventId: EVENT, returnedAt: null },
      data: { returnedAt: expect.any(Date), returnedByMeepleId: ACTOR },
    });
  });
});
