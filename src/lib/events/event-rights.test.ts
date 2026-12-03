import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const hasPermissionMock = vi.fn();
vi.mock("@/lib/auth/permissions", () => ({
  hasPermission: (...args: unknown[]) => hasPermissionMock(...args),
}));

const {
  hasEventRoleGrantedPermission,
  listEventRoleGrantedKeys,
  hasEventPermissionForMeeple,
  hasEventOperateAccess,
} = await import("./event-rights");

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

describe("hasEventPermissionForMeeple (#740)", () => {
  it("is true for a durable permission without consulting bookings", async () => {
    prismaMock.meeple.findUnique.mockResolvedValue({
      neonAuthUserId: "u1",
    } as never);
    hasPermissionMock.mockResolvedValue(true);

    expect(await hasEventPermissionForMeeple("m1", "event:explainer")).toBe(
      true,
    );
    expect(prismaMock.shiftBooking.findFirst).not.toHaveBeenCalled();
  });

  it("falls back to the helper-role grant", async () => {
    prismaMock.meeple.findUnique.mockResolvedValue({
      neonAuthUserId: null,
    } as never);
    prismaMock.shiftBooking.findFirst.mockResolvedValue({ id: "b" } as never);

    expect(
      await hasEventPermissionForMeeple("m1", "event:explainer", "e1", NOW),
    ).toBe(true);
  });

  it("is false without either", async () => {
    prismaMock.meeple.findUnique.mockResolvedValue({
      neonAuthUserId: "u1",
    } as never);
    hasPermissionMock.mockResolvedValue(false);

    expect(await hasEventPermissionForMeeple("m1", "event:explainer")).toBe(
      false,
    );
  });
});

describe("hasEventOperateAccess (#840)", () => {
  it("grants with event:operate while a club-games event runs (whole event span)", async () => {
    hasPermissionMock.mockResolvedValue(true);
    prismaMock.event.findFirst.mockResolvedValue({ id: "e1" } as never);

    expect(await hasEventOperateAccess("u1", "e1", NOW)).toBe(true);
    expect(prismaMock.event.findFirst.mock.calls[0]![0]!.where).toEqual({
      startsAt: { lte: NOW },
      OR: [{ endsAt: null }, { endsAt: { gte: NOW } }],
      hasClubGames: true,
      visibility: { not: "DRAFT" },
      id: "e1",
    });
  });

  it("denies without the permission, without querying events", async () => {
    hasPermissionMock.mockResolvedValue(false);

    expect(await hasEventOperateAccess("u1", undefined, NOW)).toBe(false);
    expect(prismaMock.event.findFirst).not.toHaveBeenCalled();
  });

  it("denies when no club-games event is running", async () => {
    hasPermissionMock.mockResolvedValue(true);
    prismaMock.event.findFirst.mockResolvedValue(null);

    expect(await hasEventOperateAccess("u1", undefined, NOW)).toBe(false);
  });
});
