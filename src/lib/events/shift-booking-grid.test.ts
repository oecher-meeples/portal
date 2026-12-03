import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
const getShiftSizeMinutes = vi.fn();
vi.mock("@/lib/events/shift-size", () => ({ getShiftSizeMinutes }));

const { validateWholeShiftBlock } = await import("./shift-booking-grid");

const at = (hour: number) => new Date(Date.UTC(2026, 9, 10, hour));

beforeEach(() => {
  getShiftSizeMinutes.mockResolvedValue(120);
  prismaMock.shift.findMany.mockResolvedValue([
    {
      capacity: 2,
      targetStartsAt: at(18),
      targetEndsAt: at(22),
      role: { hasShifts: true },
    },
  ] as never);
});

describe("validateWholeShiftBlock (#768)", () => {
  it("accepts one or several whole shifts", async () => {
    expect(
      await validateWholeShiftBlock({ dayId: "d" }, at(18), at(20)),
    ).toBeNull();
    expect(
      await validateWholeShiftBlock({ dayId: "d" }, at(18), at(22)),
    ).toBeNull();
  });

  it("rejects part shifts", async () => {
    expect(
      await validateWholeShiftBlock({ dayId: "d" }, at(18), at(19)),
    ).toMatch(/ganzen Schichten/);
  });

  it("ignores list roles when computing the grid", async () => {
    prismaMock.shift.findMany.mockResolvedValue([
      {
        capacity: 2,
        targetStartsAt: at(18),
        targetEndsAt: at(22),
        role: { hasShifts: true },
      },
      {
        capacity: 3,
        targetStartsAt: at(12),
        targetEndsAt: at(23),
        role: { hasShifts: false },
      },
    ] as never);

    expect(
      await validateWholeShiftBlock({ dayId: "d" }, at(18), at(20)),
    ).toBeNull();
  });
});
