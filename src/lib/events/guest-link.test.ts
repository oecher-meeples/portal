import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { linkGuestToMeeple } = await import("./guest-link");

const at = (hour: number) => new Date(Date.UTC(2026, 11, 5, hour));
const booking = (
  id: string,
  shiftId: string,
  from: number,
  to: number,
  hasShifts = true,
) => ({
  id,
  shiftId,
  startsAt: at(from),
  endsAt: at(to),
  shift: { capacity: 2, role: { name: "Küche", hasShifts } },
});

beforeEach(() => {
  prismaMock.$transaction.mockImplementation((arg) =>
    typeof arg === "function" ? arg(prismaMock) : Promise.all(arg as never),
  );
  prismaMock.guest.findUnique.mockResolvedValue({ id: "g1" } as never);
  prismaMock.meeple.findUnique.mockResolvedValue({
    neonAuthUserId: "u1",
    anonymizedAt: null,
  } as never);
  prismaMock.shiftBooking.findMany.mockResolvedValue([]);
  prismaMock.helperAvailability.findMany.mockResolvedValue([]);
});

describe("linkGuestToMeeple (#821)", () => {
  it("rejects a meeple without portal access", async () => {
    prismaMock.meeple.findUnique.mockResolvedValue({
      neonAuthUserId: null,
      anonymizedAt: null,
    } as never);
    await expect(linkGuestToMeeple("g1", "m1")).rejects.toThrow(
      "Das Meeple hat keinen Portalzugang.",
    );
  });

  it("moves availabilities and bookings and deletes the guest", async () => {
    prismaMock.helperAvailability.findMany
      .mockResolvedValueOnce([{ dayId: "d2" }] as never)
      .mockResolvedValueOnce([
        { id: "a1", dayId: "d1" },
        { id: "a2", dayId: "d2" },
      ] as never);

    expect(await linkGuestToMeeple("g1", "m1")).toEqual({ linked: true });

    // Tag d2 hat das Meeple schon — dessen Meldung bleibt, die des Gastes entfällt.
    expect(prismaMock.helperAvailability.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["a2"] } },
    });
    expect(prismaMock.helperAvailability.updateMany).toHaveBeenCalledWith({
      where: { guestId: "g1" },
      data: { meepleId: "m1", guestId: null },
    });
    expect(prismaMock.shiftBooking.updateMany).toHaveBeenCalledWith({
      where: { guestId: "g1" },
      data: { meepleId: "m1", guestId: null },
    });
    expect(prismaMock.guest.delete).toHaveBeenCalledWith({
      where: { id: "g1" },
    });
  });

  it("reports overlapping bookings without changing anything", async () => {
    prismaMock.shiftBooking.findMany
      .mockResolvedValueOnce([booking("gb1", "s1", 10, 12)] as never)
      .mockResolvedValueOnce([booking("mb1", "s2", 11, 13)] as never);

    const result = await linkGuestToMeeple("g1", "m1");

    expect(result).toEqual({
      conflicts: [
        expect.objectContaining({
          guestBookingId: "gb1",
          meepleBookingIds: ["mb1"],
        }),
      ],
    });
    expect(prismaMock.guest.delete).not.toHaveBeenCalled();
    expect(prismaMock.shiftBooking.updateMany).not.toHaveBeenCalled();
  });

  it("does not treat back-to-back bookings as a conflict", async () => {
    prismaMock.shiftBooking.findMany
      .mockResolvedValueOnce([booking("gb1", "s1", 10, 12)] as never)
      .mockResolvedValueOnce([booking("mb1", "s2", 12, 14)] as never);

    expect(await linkGuestToMeeple("g1", "m1")).toEqual({ linked: true });
  });

  it("deletes the guest's conflicting bookings on request", async () => {
    prismaMock.shiftBooking.findMany
      .mockResolvedValueOnce([booking("gb1", "s1", 10, 12)] as never)
      .mockResolvedValueOnce([booking("mb1", "s2", 11, 13)] as never);

    await linkGuestToMeeple("g1", "m1", "delete-guest-bookings");

    expect(prismaMock.shiftBooking.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["gb1"] } },
    });
    expect(prismaMock.guest.delete).toHaveBeenCalled();
  });

  it("deletes the meeple's conflicting bookings on request", async () => {
    prismaMock.shiftBooking.findMany
      .mockResolvedValueOnce([booking("gb1", "s1", 10, 12)] as never)
      .mockResolvedValueOnce([booking("mb1", "s2", 11, 13)] as never);

    await linkGuestToMeeple("g1", "m1", "delete-meeple-bookings");

    expect(prismaMock.shiftBooking.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["mb1"] } },
    });
  });

  it("flags a filler role the meeple already holds on the same shift", async () => {
    prismaMock.shiftBooking.findMany
      .mockResolvedValueOnce([booking("gb1", "s9", 10, 22, false)] as never)
      .mockResolvedValueOnce([booking("mb1", "s9", 10, 22, false)] as never);

    const result = await linkGuestToMeeple("g1", "m1");

    expect(result).toEqual({
      conflicts: [expect.objectContaining({ meepleBookingIds: ["mb1"] })],
    });
  });
});
