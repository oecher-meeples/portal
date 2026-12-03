import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/auth/action-guards", async () =>
  (await import("@/lib/__mocks__/action-guards")).actionGuardsFrom((...args) =>
    requirePermissionMock(...args),
  ),
);

const requirePermissionMock = vi.fn();

const { SHIFT_PLAN_CSV_COLUMNS } = await import("@/lib/events/shift-plan-csv");
const { exportShiftPlanCsv, exportShiftPlanPdf } =
  await import("./shift-plan-export-actions");

class ForbiddenError extends Error {}

const CRLF = String.fromCharCode(13, 10);

beforeEach(() => {
  requirePermissionMock.mockResolvedValue({ id: "admin-user" });
  prismaMock.eventDay.findMany.mockResolvedValue([
    { id: "day-1", date: new Date("2026-08-27T00:00:00Z") },
    { id: "day-2", date: new Date("2026-08-28T00:00:00Z") },
  ] as never);
});

describe("without the events:manage permission", () => {
  it("reads nothing from the database", async () => {
    requirePermissionMock.mockRejectedValue(new ForbiddenError("/403"));

    await expect(
      exportShiftPlanCsv("event-1", { dayIds: ["day-1"] }),
    ).rejects.toThrow(ForbiddenError);
    expect(prismaMock.eventDay.findMany).not.toHaveBeenCalled();
    expect(prismaMock.shiftBooking.findMany).not.toHaveBeenCalled();
  });
});

describe("exportShiftPlanCsv (#917)", () => {
  const booking = (
    dayId: string,
    role: string,
    person: string,
    done: boolean,
  ) => ({
    startsAt: new Date("2026-08-27T16:00:00Z"),
    endsAt: new Date("2026-08-27T20:00:00Z"),
    confirmedAt: done ? new Date("2026-08-20T10:00:00Z") : null,
    meeple: { displayName: person },
    shift: { dayId, role: { name: role } },
  });

  it("asks for at least one day and ignores day ids of other events", async () => {
    expect(
      await exportShiftPlanCsv("event-1", { dayIds: ["foreign"] }),
    ).toEqual({ error: "Bitte mindestens einen Tag wählen." });
    expect(prismaMock.shiftBooking.findMany).not.toHaveBeenCalled();
  });

  it("queries only the chosen days and writes a Datum column", async () => {
    prismaMock.shiftBooking.findMany.mockResolvedValue([
      booking("day-1", "Theke", "Alex", true),
      booking("day-2", "Aufbau", "Sam", false),
    ] as never);

    const result = await exportShiftPlanCsv("event-1", {
      dayIds: ["day-1", "day-2", "foreign"],
    });

    expect(prismaMock.shiftBooking.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { shift: { dayId: { in: ["day-1", "day-2"] } } },
      }),
    );
    if ("error" in result) throw new Error(result.error);
    expect(result.files).toHaveLength(1);
    const lines = result.files[0].csv.split(CRLF);
    expect(lines[0]).toBe(SHIFT_PLAN_CSV_COLUMNS.join(";"));
    expect(lines[1]).toContain("27.08.2026;Theke");
    expect(lines[1]).toContain("bestätigt");
    expect(lines[2]).toContain("28.08.2026;Aufbau");
    expect(lines[2]).toContain("offen");
  });

  it("returns one file per day with perDay", async () => {
    prismaMock.shiftBooking.findMany.mockResolvedValue([
      booking("day-1", "Theke", "Alex", true),
    ] as never);

    const result = await exportShiftPlanCsv("event-1", {
      dayIds: ["day-1", "day-2"],
      perDay: true,
    });

    if ("error" in result) throw new Error(result.error);
    expect(result.files.map((f) => f.filename)).toEqual([
      "schichtplan-2026-08-27.csv",
      "schichtplan-2026-08-28.csv",
    ]);
    expect(result.files.map((f) => f.rowCount)).toEqual([1, 0]);
  });
});

describe("exportShiftPlanPdf", () => {
  const day = { id: "d1", date: new Date(2026, 11, 4), availabilities: [] };

  it("requires the events:manage permission", async () => {
    requirePermissionMock.mockRejectedValue(new ForbiddenError("/403"));

    await expect(exportShiftPlanPdf("event-1")).rejects.toThrow(ForbiddenError);
    expect(prismaMock.event.findUnique).not.toHaveBeenCalled();
  });

  it("errors for an unknown event and for an event without shifts", async () => {
    prismaMock.event.findUnique.mockResolvedValueOnce(null);
    expect(await exportShiftPlanPdf("event-1")).toEqual({
      error: "Event wurde nicht gefunden.",
    });

    prismaMock.event.findUnique.mockResolvedValueOnce({
      title: "Spieletage",
      days: [day],
      shifts: [],
    } as never);
    expect(await exportShiftPlanPdf("event-1")).toEqual({
      error: "Es sind noch keine Schichten angelegt.",
    });
  });

  it("returns a base64 PDF named after the event", async () => {
    prismaMock.event.findUnique.mockResolvedValue({
      title: "Spieletage 2026",
      days: [day],
      shifts: [
        {
          dayId: "d1",
          roleId: "r1",
          capacity: 1,
          targetStartsAt: new Date(2026, 11, 4, 10),
          targetEndsAt: new Date(2026, 11, 4, 14),
          role: { name: "Küche", hasShifts: true },
          bookings: [
            {
              meepleId: null,
              guestId: "g1",
              startsAt: new Date(2026, 11, 4, 10),
              endsAt: new Date(2026, 11, 4, 14),
              slotIndex: null,
              meeple: null,
              guest: { name: "Max" },
            },
          ],
        },
      ],
    } as never);

    const result = await exportShiftPlanPdf("event-1");

    if ("error" in result) throw new Error(result.error);
    expect(result.filename).toBe("schichtplan-spieletage-2026.pdf");
    expect(Buffer.from(result.base64, "base64").subarray(0, 5).toString()).toBe(
      "%PDF-",
    );
  });
});
