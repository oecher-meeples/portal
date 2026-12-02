import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/action-guards", async () =>
  (await import("@/lib/__mocks__/action-guards")).actionGuardsFrom((...args) =>
    requirePermissionMock(...args),
  ),
);

const requirePermissionMock = vi.fn();

const { createShift, updateShift, deleteShift, applyShiftMatrix } =
  await import("./shift-actions");

class ForbiddenError extends Error {}

const VALID_INPUT = {
  roleId: "role-theke",
  dayId: "day-1",
  targetStartsAt: new Date("2026-10-10T10:00:00Z"),
  targetEndsAt: new Date("2026-10-10T14:00:00Z"),
  capacity: 2,
};

beforeEach(() => {
  requirePermissionMock.mockResolvedValue({ id: "admin-user" });
  // Öffnungszeit 10:00–22:00 Berlin (MESZ) → erlaubt 09:00–23:00 = 07:00–21:00 UTC
  prismaMock.eventDay.findUnique.mockResolvedValue({
    date: new Date("2026-10-10T00:00:00Z"),
    startsAt: new Date("2026-10-10T08:00:00Z"),
    endsAt: new Date("2026-10-10T20:00:00Z"),
  } as never);
  prismaMock.helperRole.findMany.mockResolvedValue([]);
  prismaMock.helperRole.findUnique.mockResolvedValue({
    hasShifts: true,
  } as never);
});

describe("without the events:manage permission", () => {
  it("changes nothing in the database", async () => {
    requirePermissionMock.mockRejectedValue(new ForbiddenError("/403"));

    await expect(createShift("event-1", VALID_INPUT)).rejects.toThrow(
      ForbiddenError,
    );
    await expect(updateShift("shift-1", VALID_INPUT)).rejects.toThrow(
      ForbiddenError,
    );
    await expect(deleteShift("shift-1")).rejects.toThrow(ForbiddenError);

    expect(prismaMock.shift.create).not.toHaveBeenCalled();
    expect(prismaMock.shift.update).not.toHaveBeenCalled();
    expect(prismaMock.shift.delete).not.toHaveBeenCalled();
  });
});

describe("createShift", () => {
  it("rejects an end before or equal to the start", async () => {
    const result = await createShift("event-1", {
      ...VALID_INPUT,
      targetEndsAt: VALID_INPUT.targetStartsAt,
    });

    expect(result).toEqual({
      error: "Das Ende muss nach dem Beginn liegen.",
    });
    expect(prismaMock.shift.create).not.toHaveBeenCalled();
  });

  it("rejects times outside opening hours ±1 h with a readable message (#920)", async () => {
    const early = await createShift("event-1", {
      ...VALID_INPUT,
      targetStartsAt: new Date("2026-10-10T06:45:00Z"),
    });
    const late = await updateShift("shift-1", {
      ...VALID_INPUT,
      targetEndsAt: new Date("2026-10-10T21:15:00Z"),
    });

    expect(early).toEqual({ error: expect.stringContaining("09:00–23:00") });
    expect(late).toEqual({ error: expect.stringContaining("Öffnungszeit") });
    expect(prismaMock.shift.create).not.toHaveBeenCalled();
    expect(prismaMock.shift.update).not.toHaveBeenCalled();
  });

  it("accepts times exactly on the bounds (#920)", async () => {
    prismaMock.shift.create.mockResolvedValue({ id: "s" } as never);

    const result = await createShift("event-1", {
      ...VALID_INPUT,
      targetStartsAt: new Date("2026-10-10T07:00:00Z"),
      targetEndsAt: new Date("2026-10-10T21:00:00Z"),
    });

    expect(result).toEqual({ success: true, id: "s" });
  });

  it("uses 00:00–24:00 for a day without opening hours (#920)", async () => {
    prismaMock.eventDay.findUnique.mockResolvedValue({
      date: new Date("2026-10-10T00:00:00Z"),
      startsAt: null,
      endsAt: null,
    } as never);
    prismaMock.shift.create.mockResolvedValue({ id: "s" } as never);

    const result = await createShift("event-1", {
      ...VALID_INPUT,
      targetStartsAt: new Date("2026-10-09T22:00:00Z"),
      targetEndsAt: new Date("2026-10-10T22:00:00Z"),
    });

    expect(result).toEqual({ success: true, id: "s" });
  });

  it("rejects a capacity below 1", async () => {
    const result = await createShift("event-1", {
      ...VALID_INPUT,
      capacity: 0,
    });

    expect(result).toEqual({
      error: "Die Kapazität muss mindestens 1 sein.",
    });
    expect(prismaMock.shift.create).not.toHaveBeenCalled();
  });

  it("stores the target value (#913) for a list role, default 15 without one", async () => {
    prismaMock.helperRole.findUnique.mockResolvedValue({
      hasShifts: false,
    } as never);
    prismaMock.shift.create.mockResolvedValue({ id: "shift-1" } as never);

    await createShift("event-1", { ...VALID_INPUT, capacity: 3 });
    await createShift("event-1", { ...VALID_INPUT, capacity: 0 });

    expect(prismaMock.shift.create).toHaveBeenNthCalledWith(1, {
      data: expect.objectContaining({ capacity: 3 }),
    });
    expect(prismaMock.shift.create).toHaveBeenNthCalledWith(2, {
      data: expect.objectContaining({ capacity: 15 }),
    });
  });

  it("creates a shift with valid input", async () => {
    prismaMock.shift.create.mockResolvedValue({ id: "shift-1" } as never);

    const result = await createShift("event-1", VALID_INPUT);

    expect(result).toEqual({ success: true, id: "shift-1" });
    expect(prismaMock.shift.create).toHaveBeenCalledWith({
      data: {
        eventId: "event-1",
        dayId: "day-1",
        roleId: "role-theke",
        targetStartsAt: VALID_INPUT.targetStartsAt,
        targetEndsAt: VALID_INPUT.targetEndsAt,
        capacity: 2,
      },
    });
  });
});

describe("updateShift", () => {
  it("rejects invalid input without writing", async () => {
    const result = await updateShift("shift-1", {
      ...VALID_INPUT,
      capacity: -1,
    });

    expect(result).toEqual({
      error: "Die Kapazität muss mindestens 1 sein.",
    });
    expect(prismaMock.shift.update).not.toHaveBeenCalled();
  });

  it("updates a shift with valid input", async () => {
    prismaMock.shift.update.mockResolvedValue({
      id: "shift-1",
      eventId: "event-1",
    } as never);

    const result = await updateShift("shift-1", VALID_INPUT);

    expect(result).toEqual({ success: true });
    expect(prismaMock.shift.update).toHaveBeenCalledWith({
      where: { id: "shift-1" },
      data: {
        dayId: "day-1",
        roleId: "role-theke",
        targetStartsAt: VALID_INPUT.targetStartsAt,
        targetEndsAt: VALID_INPUT.targetEndsAt,
        capacity: 2,
      },
    });
  });
});

describe("deleteShift", () => {
  it("deletes a shift together with its bookings (cascade)", async () => {
    prismaMock.shift.delete.mockResolvedValue({
      id: "shift-1",
      eventId: "event-1",
    } as never);

    const result = await deleteShift("shift-1");

    expect(result).toEqual({ success: true });
    expect(prismaMock.shift.delete).toHaveBeenCalledWith({
      where: { id: "shift-1" },
    });
  });
});

describe("applyShiftMatrix", () => {
  const add = [
    {
      dayId: "day-1",
      roleId: "role-theke",
      targetStartsAt: VALID_INPUT.targetStartsAt,
      targetEndsAt: VALID_INPUT.targetEndsAt,
    },
  ];

  it("creates added cells with capacity 1 and deletes removed shifts of the event", async () => {
    const result = await applyShiftMatrix("event-1", {
      add,
      removeShiftIds: ["shift-9"],
    });

    expect(result).toEqual({ success: true });
    expect(prismaMock.shift.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["shift-9"] }, eventId: "event-1" },
    });
    expect(prismaMock.shift.createMany).toHaveBeenCalledWith({
      data: [{ ...add[0], eventId: "event-1", capacity: 1 }],
    });
  });

  it("creates cells of list roles with the default target value 15 (#913)", async () => {
    prismaMock.helperRole.findMany.mockResolvedValue([
      { id: "role-theke" },
    ] as never);

    await applyShiftMatrix("event-1", { add, removeShiftIds: [] });

    expect(prismaMock.shift.createMany).toHaveBeenCalledWith({
      data: [{ ...add[0], eventId: "event-1", capacity: 15 }],
    });
  });

  it("writes nothing for an invalid time range", async () => {
    const result = await applyShiftMatrix("event-1", {
      add: [{ ...add[0], targetEndsAt: add[0].targetStartsAt }],
      removeShiftIds: ["shift-9"],
    });

    expect(result).toEqual({ error: "Das Ende muss nach dem Beginn liegen." });
    expect(prismaMock.shift.deleteMany).not.toHaveBeenCalled();
  });

  it("requires the events:manage permission", async () => {
    requirePermissionMock.mockRejectedValue(new ForbiddenError("/403"));
    await expect(
      applyShiftMatrix("event-1", { add, removeShiftIds: [] }),
    ).rejects.toThrow(ForbiddenError);
    expect(prismaMock.shift.createMany).not.toHaveBeenCalled();
  });
});
