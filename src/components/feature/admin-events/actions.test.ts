import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/action-guards", async () =>
  (await import("@/lib/__mocks__/action-guards")).actionGuardsFrom((...args) =>
    requirePermissionMock(...args),
  ),
);

const syncEventUnitMock = vi.fn();
const eventUnitHasGamesMock = vi.fn();
vi.mock("@/lib/ludothek/event-unit-lifecycle", () => ({
  syncEventUnit: (...args: unknown[]) => syncEventUnitMock(...args),
  eventUnitHasGames: (...args: unknown[]) => eventUnitHasGamesMock(...args),
}));

const requirePermissionMock = vi.fn();

const { createEvent, updateEvent, deleteEvent, setEventHelperPhase } =
  await import("./actions");

class ForbiddenError extends Error {}

const VALID_INPUT = {
  title: "Spieletag Herbst",
  startsAt: new Date("2026-10-10T10:00:00Z"),
  endsAt: new Date("2026-10-10T18:00:00Z"),
  location: "Vereinsheim",
};

beforeEach(() => {
  requirePermissionMock.mockResolvedValue({ id: "admin-user" });
});

describe("without the events:manage permission", () => {
  it("changes nothing in the database", async () => {
    requirePermissionMock.mockRejectedValue(new ForbiddenError("/403"));

    await expect(createEvent(VALID_INPUT)).rejects.toThrow(ForbiddenError);
    await expect(updateEvent("event-1", VALID_INPUT)).rejects.toThrow(
      ForbiddenError,
    );
    await expect(deleteEvent("event-1")).rejects.toThrow(ForbiddenError);

    expect(prismaMock.event.create).not.toHaveBeenCalled();
    expect(prismaMock.event.update).not.toHaveBeenCalled();
    expect(prismaMock.event.delete).not.toHaveBeenCalled();
  });
});

describe("hasClubGames flag (#755)", () => {
  it("defaults to false on create and passes the flag on update", async () => {
    prismaMock.event.findUnique.mockResolvedValue(null);
    prismaMock.event.create.mockResolvedValue({ id: "e", slug: "s" } as never);
    prismaMock.event.update.mockResolvedValue({ id: "e" } as never);

    await createEvent(VALID_INPUT);
    expect(prismaMock.event.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ hasClubGames: false }),
    });

    await updateEvent("e", { ...VALID_INPUT, hasClubGames: true });
    expect(prismaMock.event.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ hasClubGames: true }),
      }),
    );
  });

  it("leaves the flag untouched on update when not given", async () => {
    prismaMock.event.findUnique.mockResolvedValue(null);
    prismaMock.event.update.mockResolvedValue({ id: "e" } as never);

    await updateEvent("e", VALID_INPUT);

    const { data } = prismaMock.event.update.mock.calls.at(-1)![0] as {
      data: Record<string, unknown>;
    };
    expect(data).not.toHaveProperty("hasClubGames");
  });
});

describe("disabling hasClubGames (#755)", () => {
  it("is rejected while games are in the event unit tree", async () => {
    prismaMock.event.findUnique.mockResolvedValue({
      id: "e",
      hasClubGames: true,
    } as never);
    eventUnitHasGamesMock.mockResolvedValue({
      hasGames: true,
      unitId: "unit-event",
    });

    const result = await updateEvent("e", {
      ...VALID_INPUT,
      hasClubGames: false,
    });

    expect(result).toMatchObject({
      error: expect.stringContaining("umgelagert"),
      moveGamesHref: "/scan?modus=uebergeben&ziel=unit-event",
    });
    expect(prismaMock.event.update).not.toHaveBeenCalled();
  });

  it("is allowed when the event unit tree is empty", async () => {
    prismaMock.event.findUnique.mockResolvedValue({
      id: "e",
      hasClubGames: true,
    } as never);
    eventUnitHasGamesMock.mockResolvedValue({ hasGames: false, unitId: "u" });
    prismaMock.event.update.mockResolvedValue({ id: "e" } as never);

    const result = await updateEvent("e", {
      ...VALID_INPUT,
      hasClubGames: false,
    });

    expect(result).toEqual({ success: true });
  });

  it("does not check games when the flag was already off", async () => {
    prismaMock.event.findUnique.mockResolvedValue({
      id: "e",
      hasClubGames: false,
    } as never);
    prismaMock.event.update.mockResolvedValue({ id: "e" } as never);

    await updateEvent("e", { ...VALID_INPUT, hasClubGames: false });

    expect(eventUnitHasGamesMock).not.toHaveBeenCalled();
  });
});

describe("event unit sync (#718)", () => {
  it("syncs the event unit after create and update", async () => {
    prismaMock.event.findUnique.mockResolvedValue(null);
    const event = { id: "event-1", slug: "spieletag-herbst", title: "T" };
    prismaMock.event.create.mockResolvedValue(event as never);
    prismaMock.event.update.mockResolvedValue(event as never);

    await createEvent(VALID_INPUT);
    await updateEvent("event-1", VALID_INPUT);

    expect(syncEventUnitMock).toHaveBeenCalledTimes(2);
    expect(syncEventUnitMock).toHaveBeenCalledWith(event);
  });
});

describe("createEvent", () => {
  it("rejects a missing title", async () => {
    const result = await createEvent({ ...VALID_INPUT, title: "  " });

    expect(result).toEqual({ error: "Bitte einen Titel angeben." });
    expect(prismaMock.event.create).not.toHaveBeenCalled();
  });

  it("rejects an end before the start", async () => {
    const result = await createEvent({
      ...VALID_INPUT,
      endsAt: new Date("2026-10-10T09:00:00Z"),
    });

    expect(result).toEqual({
      error: "Das Ende darf nicht vor dem Start liegen.",
    });
    expect(prismaMock.event.create).not.toHaveBeenCalled();
  });

  it("generates a slug from the title", async () => {
    prismaMock.event.findUnique.mockResolvedValue(null);
    prismaMock.event.create.mockResolvedValue({
      id: "event-1",
      slug: "spieletag-herbst",
    } as never);

    const result = await createEvent(VALID_INPUT);

    expect(result).toEqual({
      success: true,
      id: "event-1",
      slug: "spieletag-herbst",
    });
    expect(prismaMock.event.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        slug: "spieletag-herbst",
        title: "Spieletag Herbst",
      }),
    });
  });

  it("resolves a slug collision with a numeric suffix", async () => {
    prismaMock.event.findUnique
      .mockResolvedValueOnce({ id: "existing" } as never)
      .mockResolvedValueOnce(null);
    prismaMock.event.create.mockResolvedValue({
      id: "event-2",
      slug: "spieletag-herbst-2",
    } as never);

    await createEvent(VALID_INPUT);

    expect(prismaMock.event.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ slug: "spieletag-herbst-2" }),
    });
  });

  it("stores endsAt as the end of that calendar day, not the submitted instant", async () => {
    prismaMock.event.findUnique.mockResolvedValue(null);
    prismaMock.event.create.mockResolvedValue({
      id: "event-1",
      slug: "spieletag-herbst",
    } as never);

    await createEvent(VALID_INPUT);

    expect(prismaMock.event.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        endsAt: new Date("2026-10-10T23:59:59.999Z"),
      }),
    });
  });

  it("creates one EventDay per day in the range (#150)", async () => {
    prismaMock.event.findUnique.mockResolvedValue(null);
    prismaMock.event.create.mockResolvedValue({
      id: "event-1",
      slug: "spieletag-herbst",
    } as never);

    await createEvent({
      ...VALID_INPUT,
      startsAt: new Date("2026-10-10T00:00:00Z"),
      endsAt: new Date("2026-10-11T00:00:00Z"),
    });

    expect(prismaMock.eventDay.createMany).toHaveBeenCalledWith({
      data: [
        {
          eventId: "event-1",
          date: new Date("2026-10-10T00:00:00Z"),
          startsAt: new Date("2026-10-10T08:00:00Z"),
          endsAt: new Date("2026-10-10T20:00:00Z"),
        },
        {
          eventId: "event-1",
          date: new Date("2026-10-11T00:00:00Z"),
          startsAt: new Date("2026-10-11T08:00:00Z"),
          endsAt: new Date("2026-10-11T20:00:00Z"),
        },
      ],
      skipDuplicates: true,
    });
  });

  it("defaults helperPhase to PLANNING when omitted (#155)", async () => {
    prismaMock.event.findUnique.mockResolvedValue(null);
    prismaMock.event.create.mockResolvedValue({
      id: "event-1",
      slug: "spieletag-herbst",
    } as never);

    await createEvent(VALID_INPUT);

    expect(prismaMock.event.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ helperPhase: "PLANNING" }),
    });
  });

  it("defaults visibility to DRAFT when omitted", async () => {
    prismaMock.event.findUnique.mockResolvedValue(null);
    prismaMock.event.create.mockResolvedValue({
      id: "event-1",
      slug: "spieletag-herbst",
    } as never);

    await createEvent(VALID_INPUT);

    expect(prismaMock.event.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ visibility: "DRAFT" }),
    });
  });

  it("stores visibility when set", async () => {
    prismaMock.event.findUnique.mockResolvedValue(null);
    prismaMock.event.create.mockResolvedValue({
      id: "event-1",
      slug: "spieletag-herbst",
    } as never);

    await createEvent({ ...VALID_INPUT, visibility: "PUBLIC" });

    expect(prismaMock.event.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ visibility: "PUBLIC" }),
    });
  });
});

describe("updateEvent", () => {
  it("re-derives the slug from the (possibly changed) title", async () => {
    prismaMock.event.findUnique.mockResolvedValue(null);
    prismaMock.event.update.mockResolvedValue({} as never);

    const result = await updateEvent("event-1", {
      ...VALID_INPUT,
      title: "Spieletag Fruehjahr",
    });

    expect(result).toEqual({ success: true });
    expect(prismaMock.event.update).toHaveBeenCalledWith({
      where: { id: "event-1" },
      data: expect.objectContaining({ slug: "spieletag-fruehjahr" }),
    });
  });

  it("excludes itself from the slug collision check", async () => {
    prismaMock.event.findUnique.mockResolvedValue({ id: "event-1" } as never);
    prismaMock.event.update.mockResolvedValue({} as never);

    await updateEvent("event-1", VALID_INPUT);

    expect(prismaMock.event.update).toHaveBeenCalledWith({
      where: { id: "event-1" },
      data: expect.objectContaining({ slug: "spieletag-herbst" }),
    });
  });

  it("drops EventDay rows for dates that fell out of the new range (#150)", async () => {
    prismaMock.event.findUnique.mockResolvedValue({ id: "event-1" } as never);
    prismaMock.event.update.mockResolvedValue({} as never);

    await updateEvent("event-1", {
      ...VALID_INPUT,
      startsAt: new Date("2026-10-10T00:00:00Z"),
      endsAt: new Date("2026-10-10T00:00:00Z"),
    });

    expect(prismaMock.eventDay.deleteMany).toHaveBeenCalledWith({
      where: {
        eventId: "event-1",
        date: { notIn: [new Date("2026-10-10T00:00:00Z")] },
      },
    });
  });
});

describe("deleteEvent", () => {
  it("rejects deleting an event that still has shifts", async () => {
    prismaMock.shift.count.mockResolvedValue(1);
    prismaMock.fleaMarketItem.count.mockResolvedValue(0);

    const result = await deleteEvent("event-1");

    expect(result).toEqual({
      error:
        "Dieses Event hat noch Schichten oder Flohmarkt-Artikel — erst diese entfernen.",
    });
    expect(prismaMock.event.delete).not.toHaveBeenCalled();
  });

  it("rejects deleting an event that still has flea market items", async () => {
    prismaMock.shift.count.mockResolvedValue(0);
    prismaMock.fleaMarketItem.count.mockResolvedValue(1);

    const result = await deleteEvent("event-1");

    expect(result.error).toMatch(/Flohmarkt-Artikel/);
    expect(prismaMock.event.delete).not.toHaveBeenCalled();
  });

  it("deletes an event without any dependents", async () => {
    prismaMock.shift.count.mockResolvedValue(0);
    prismaMock.fleaMarketItem.count.mockResolvedValue(0);
    prismaMock.event.delete.mockResolvedValue({} as never);

    const result = await deleteEvent("event-1");

    expect(result).toEqual({ success: true });
    expect(prismaMock.event.delete).toHaveBeenCalledWith({
      where: { id: "event-1" },
    });
  });
});

describe("setEventHelperPhase (#676)", () => {
  it("requires events:manage and changes nothing without it", async () => {
    requirePermissionMock.mockRejectedValue(new ForbiddenError("/403"));

    await expect(
      setEventHelperPhase("event-1", "CONFIRMATION_REQUESTED"),
    ).rejects.toThrow(ForbiddenError);
    expect(prismaMock.event.update).not.toHaveBeenCalled();
  });

  it("writes the phase to the event", async () => {
    prismaMock.event.update.mockResolvedValue({} as never);

    const result = await setEventHelperPhase(
      "event-1",
      "CONFIRMATION_REQUESTED",
    );

    expect(result).toEqual({ success: true });
    expect(prismaMock.event.update).toHaveBeenCalledWith({
      where: { id: "event-1" },
      data: { helperPhase: "CONFIRMATION_REQUESTED" },
    });
  });

  it("does not touch bookings when switching back (confirmedAt is kept)", async () => {
    prismaMock.event.update.mockResolvedValue({} as never);

    await setEventHelperPhase("event-1", "SEEKING");

    expect(prismaMock.shiftBooking.updateMany).not.toHaveBeenCalled();
  });

  it("rejects an unknown phase", async () => {
    const result = await setEventHelperPhase("event-1", "BOGUS" as never);

    expect(result).toEqual({ error: "Ungültige Helfersichtbarkeit." });
    expect(prismaMock.event.update).not.toHaveBeenCalled();
  });
});

describe("event helper phase defaults (#680)", () => {
  it("createEvent starts as Entwurf and Planungsphase", async () => {
    prismaMock.event.findUnique.mockResolvedValue(null);
    prismaMock.event.create.mockResolvedValue({
      id: "event-1",
      slug: "spieletag-herbst",
    } as never);

    await createEvent(VALID_INPUT);

    expect(prismaMock.event.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        visibility: "DRAFT",
        helperPhase: "PLANNING",
      }),
    });
  });

  it("updateEvent leaves the helper phase to setEventHelperPhase", async () => {
    prismaMock.event.findUnique.mockResolvedValue(null);
    prismaMock.event.update.mockResolvedValue({} as never);

    await updateEvent("event-1", VALID_INPUT);

    const call = prismaMock.event.update.mock.calls[0][0];
    expect(call.data).not.toHaveProperty("helperPhase");
  });
});
