import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const closeAndOpenMock = vi.fn();
vi.mock("@/lib/ludothek/holdings", () => ({
  closeAndOpen: (...args: unknown[]) => closeAndOpenMock(...args),
}));
vi.mock("@/lib/ludothek/holdings-lookup", () => ({
  ensureUnsortiertUnit: async () => ({ id: "unsortiert" }),
}));
vi.mock("@/lib/events/event-test-server", () => ({
  readEventTestEventId: async () => null,
}));

const {
  addCopyToEvent,
  listEventAddTargets,
  listEventRemoveTargets,
  removeCopyFromEvent,
} = await import("./event-copy-transfer");

function unit(
  id: string,
  code: string,
  extra: Partial<{
    parentUnitId: string;
    eventId: string;
    createdForEventId: string;
    retiredAt: Date;
  }> = {},
) {
  return {
    id,
    code,
    label: id,
    parentUnitId: null,
    eventId: null,
    createdForEventId: null,
    retiredAt: null,
    ...extra,
  };
}

const BOOKING = {
  gameCopyId: "copy-1",
  eventId: "event-1",
  actorMeepleId: "me",
};

function holdingIn(unitId: string | null) {
  prismaMock.gameHolding.findFirst.mockResolvedValue({
    id: "h1",
    unitId,
  } as never);
}

beforeEach(() => {
  closeAndOpenMock.mockReset();
  prismaMock.$transaction.mockImplementation(((
    fn: (tx: typeof prismaMock) => unknown,
  ) => fn(prismaMock)) as never);
  prismaMock.storageUnit.findMany.mockResolvedValue([
    unit("cellar", "OM-BOX-0001"),
    unit("shelf", "OM-REG-0001", { parentUnitId: "root" }),
    unit("root", "OM-BOX-0002", { eventId: "event-1" }),
    unit("other-root", "OM-BOX-0003", { eventId: "event-2" }),
    unit("loose", "OM-REG-0002", { createdForEventId: "event-1" }),
    unit("gone", "OM-BOX-0004", { retiredAt: new Date() }),
    unit("unsortiert", "OM-BOX-0000"),
  ] as never);
  prismaMock.event.findUnique.mockResolvedValue({
    id: "event-1",
    startsAt: new Date(),
    endsAt: null,
  } as never);
  prismaMock.gameCopy.findUnique.mockResolvedValue({
    status: "ACTIVE",
  } as never);
  prismaMock.eventLoan.findFirst.mockResolvedValue(null);
  holdingIn("cellar");
});

describe("targets (#1045)", () => {
  it("offers only the event's units, its own unit first", async () => {
    const targets = await listEventAddTargets("event-1");

    expect(targets.map((t) => t.id)).toEqual(["root", "shelf"]);
  });

  it("offers no unit of any event for removal, Unsortiert as default", async () => {
    const { defaultUnitId, targets } = await listEventRemoveTargets();

    expect(defaultUnitId).toBe("unsortiert");
    expect(targets.map((t) => t.id)).toEqual(["unsortiert", "cellar"]);
  });
});

describe("addCopyToEvent (#1045)", () => {
  it.each([
    ["a unit", "cellar", "RELOCATION"],
    ["a person", null, "RETURN"],
  ])("books a copy coming from %s", async (_name, from, origin) => {
    holdingIn(from);

    await addCopyToEvent({ ...BOOKING, toUnitId: "shelf" });

    expect(closeAndOpenMock).toHaveBeenCalledWith(
      prismaMock,
      expect.objectContaining({ target: { unitId: "shelf" }, origin }),
    );
  });

  it.each([
    ["a foreign unit", "cellar", () => {}, /gehört nicht/],
    ["a copy already there", "shelf", () => holdingIn("root"), /schon beim/],
    [
      "an open loan",
      "shelf",
      () => prismaMock.eventLoan.findFirst.mockResolvedValue({} as never),
      /verliehen/,
    ],
    [
      "a deinventarised copy",
      "shelf",
      () =>
        prismaMock.gameCopy.findUnique.mockResolvedValue({
          status: "DEINVENTARISED",
        } as never),
      /deinventarisiert/,
    ],
    [
      "a missing copy",
      "shelf",
      () => prismaMock.gameCopy.findUnique.mockResolvedValue(null),
      /nicht gefunden/,
    ],
    [
      "an event long over",
      "shelf",
      () =>
        prismaMock.event.findUnique.mockResolvedValue({
          id: "event-1",
          startsAt: new Date("2020-01-01"),
          endsAt: new Date("2020-01-02"),
        } as never),
      /rund um das Event/,
    ],
  ])("refuses %s", async (_name, toUnitId, arrange, message) => {
    arrange();

    await expect(addCopyToEvent({ ...BOOKING, toUnitId })).rejects.toThrow(
      message,
    );
    expect(closeAndOpenMock).not.toHaveBeenCalled();
  });
});

describe("removeCopyFromEvent (#1045)", () => {
  it("moves a copy out of the event tree", async () => {
    holdingIn("shelf");

    await removeCopyFromEvent({ ...BOOKING, toUnitId: "unsortiert" });

    expect(closeAndOpenMock).toHaveBeenCalledWith(
      prismaMock,
      expect.objectContaining({ target: { unitId: "unsortiert" } }),
    );
  });

  it.each([
    ["a unit of another event", "shelf", "other-root", /kein gültiges Ziel/],
    ["a copy that is elsewhere", "cellar", "unsortiert", /nicht beim Event/],
  ])("refuses %s", async (_name, from, toUnitId, message) => {
    holdingIn(from);

    await expect(removeCopyFromEvent({ ...BOOKING, toUnitId })).rejects.toThrow(
      message,
    );
    expect(closeAndOpenMock).not.toHaveBeenCalled();
  });
});
