import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
const validateWholeShiftBlock = vi.fn();
vi.mock("@/lib/events/shift-booking-grid", () => ({ validateWholeShiftBlock }));

const { assignShiftBooking } = await import("./shift-booking-assignment");

const SHIFT = {
  id: "shift-1",
  dayId: "day-1",
  roleId: "role-kueche",
  capacity: 2,
  role: { hasShifts: true },
};
const START = new Date("2026-10-10T10:00:00Z");
const END = new Date("2026-10-10T14:00:00Z");

beforeEach(() => {
  validateWholeShiftBlock.mockResolvedValue(null);
  prismaMock.shift.findUnique.mockResolvedValue(SHIFT as never);
  prismaMock.helperAvailability.findFirst.mockResolvedValue({
    meepleId: "meeple-1",
    dayId: "day-1",
    startsAt: new Date("2026-10-10T08:00:00Z"),
    endsAt: new Date("2026-10-10T18:00:00Z"),
    roles: [{ roleId: "role-kueche" }],
  } as never);
  prismaMock.shiftBooking.findFirst.mockResolvedValue(null);
  prismaMock.shiftBooking.findMany.mockResolvedValue([]);
});

describe("assignShiftBooking — Zusammenlegen (#972)", () => {
  const neighbor = (overrides: Record<string, unknown> = {}) => ({
    id: "prev",
    startsAt: new Date("2026-10-10T08:00:00Z"),
    endsAt: START,
    confirmedAt: new Date("2026-10-09T10:00:00Z"),
    ...overrides,
  });

  it("extends the earlier block of the same shift instead of creating a new one", async () => {
    prismaMock.shiftBooking.findMany.mockResolvedValue([neighbor()] as never);

    const result = await assignShiftBooking({
      shiftId: "shift-1",
      helperId: "meeple-1",
      startsAt: START,
      endsAt: END,
    });

    expect(result).toEqual({ success: true });
    expect(prismaMock.shiftBooking.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          meepleId: "meeple-1",
          shiftId: "shift-1",
        }),
      }),
    );
    expect(prismaMock.shiftBooking.update).toHaveBeenCalledWith({
      where: { id: "prev" },
      data: {
        startsAt: new Date("2026-10-10T08:00:00Z"),
        endsAt: END,
        // Neue Zeit nicht bestätigt: der zusammengelegte Block ist es auch nicht.
        confirmedAt: null,
      },
    });
    expect(prismaMock.shiftBooking.create).not.toHaveBeenCalled();
    expect(prismaMock.shiftBooking.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: [] } },
    });
  });

  it("deletes the moved block when it is merged into an earlier one", async () => {
    prismaMock.shiftBooking.findMany.mockResolvedValue([neighbor()] as never);
    prismaMock.shiftBooking.findUnique.mockResolvedValue({
      startsAt: new Date("2026-10-10T16:00:00Z"),
      endsAt: new Date("2026-10-10T18:00:00Z"),
      confirmedAt: null,
    } as never);

    await assignShiftBooking({
      shiftId: "shift-1",
      helperId: "meeple-1",
      startsAt: START,
      endsAt: END,
      bookingId: "moved",
    });

    expect(prismaMock.shiftBooking.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["moved"] } },
    });
  });

  it("does not look for neighbors on filler roles", async () => {
    prismaMock.shift.findUnique.mockResolvedValue({
      ...SHIFT,
      role: { hasShifts: false },
    } as never);

    await assignShiftBooking({
      shiftId: "shift-1",
      helperId: "meeple-1",
      startsAt: START,
      endsAt: END,
    });

    expect(prismaMock.shiftBooking.findMany).not.toHaveBeenCalled();
  });
});
