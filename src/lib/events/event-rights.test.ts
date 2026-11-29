import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { hasEventRoleGrantedPermission, listEventRoleGrantedKeys } =
  await import("./event-rights");

const NOW = new Date("2027-05-10T22:00:00Z");

beforeEach(() => {
  prismaMock.shiftBooking.findFirst.mockResolvedValue(null);
  prismaMock.shiftBooking.findMany.mockResolvedValue([]);
});

describe("hasEventRoleGrantedPermission (#739)", () => {
  it("grants for the whole running event, not just the booked block", async () => {
    prismaMock.shiftBooking.findFirst.mockResolvedValue({ id: "b" } as never);

    expect(
      await hasEventRoleGrantedPermission("m1", "event:games", "e1", NOW),
    ).toBe(true);
    const where = prismaMock.shiftBooking.findFirst.mock.calls[0]![0]!.where!;
    expect(where).toEqual({
      meepleId: "m1",
      shift: {
        eventId: "e1",
        event: {
          startsAt: { lte: NOW },
          OR: [{ endsAt: null }, { endsAt: { gte: NOW } }],
        },
        role: { grantsPermissionKey: "event:games" },
      },
    });
    expect(where).not.toHaveProperty("startsAt");
  });

  it("denies without a matching booking (after the event or without booking)", async () => {
    expect(
      await hasEventRoleGrantedPermission("m1", "event:games", "e1", NOW),
    ).toBe(false);
  });

  it("never applies to non-event keys such as the cash desk", async () => {
    prismaMock.shiftBooking.findFirst.mockResolvedValue({ id: "b" } as never);
    expect(await hasEventRoleGrantedPermission("m1", "events:manage")).toBe(
      false,
    );
    expect(prismaMock.shiftBooking.findFirst).not.toHaveBeenCalled();
  });

  it("matches any running event when no event id is given", async () => {
    await hasEventRoleGrantedPermission("m1", "event:stats", undefined, NOW);
    const where = prismaMock.shiftBooking.findFirst.mock.calls[0]![0]!.where!;
    expect(where.shift).not.toHaveProperty("eventId");
  });
});

describe("listEventRoleGrantedKeys (#739)", () => {
  it("lists distinct known event keys", async () => {
    const booking = (key: string | null) => ({
      shift: { role: { grantsPermissionKey: key } },
    });
    prismaMock.shiftBooking.findMany.mockResolvedValue([
      booking("event:games"),
      booking("event:games"),
      booking("event:unbekannt"),
    ] as never);

    expect(await listEventRoleGrantedKeys("m1", NOW)).toEqual(["event:games"]);
  });
});
