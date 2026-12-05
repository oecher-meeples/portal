import { describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { loadShiftPlanView, pickDefaultShiftPlanDay } =
  await import("./shift-plan-view");

const date = (day: number) => new Date(Date.UTC(2027, 4, day));
const days = [
  { dayId: "d1", date: date(8) },
  { dayId: "d2", date: date(9) },
];

describe("pickDefaultShiftPlanDay (#1032)", () => {
  it("prefers today, then the next day, then the last one", () => {
    expect(
      pickDefaultShiftPlanDay(days, new Date("2027-05-09T10:00:00Z")),
    ).toBe("d2");
    expect(
      pickDefaultShiftPlanDay(days, new Date("2027-05-01T10:00:00Z")),
    ).toBe("d1");
    expect(
      pickDefaultShiftPlanDay(days, new Date("2027-06-01T10:00:00Z")),
    ).toBe("d2");
    expect(pickDefaultShiftPlanDay([])).toBeNull();
  });

  it("takes the calendar day in Berlin", () => {
    expect(
      pickDefaultShiftPlanDay(days, new Date("2027-05-08T22:30:00Z")),
    ).toBe("d2");
  });
});

describe("loadShiftPlanView (#1032)", () => {
  it("returns an empty plan for an unknown event", async () => {
    prismaMock.event.findUnique.mockResolvedValue(null);
    expect(await loadShiftPlanView("x", "me")).toEqual({
      days: [],
      helpers: {},
      defaultDayId: null,
    });
  });

  it("describes helpers and marks unconfirmed blocks", async () => {
    const booking = {
      startsAt: new Date("2027-05-08T08:00:00Z"),
      endsAt: new Date("2027-05-08T10:00:00Z"),
      slotIndex: null,
    };
    prismaMock.event.findUnique.mockResolvedValue({
      title: "Spieletage",
      days: [{ id: "d1", date: date(8) }],
      shifts: [
        {
          dayId: "d1",
          roleId: "theke",
          capacity: 2,
          targetStartsAt: booking.startsAt,
          targetEndsAt: booking.endsAt,
          role: { name: "Theke", hasShifts: true },
          bookings: [
            {
              ...booking,
              meepleId: "me",
              guestId: null,
              confirmedAt: null,
              meeple: {
                displayName: "Alex",
                profilePictureUrl: "https://blob.example/alex.jpg",
                profilePictureVisibility: "INTERN",
              },
              guest: null,
            },
            {
              ...booking,
              meepleId: null,
              guestId: "g1",
              confirmedAt: new Date("2027-05-01T00:00:00Z"),
              meeple: null,
              guest: { name: "Sam" },
            },
          ],
        },
      ],
    } as never);

    const view = await loadShiftPlanView("e1", "me");

    expect(view.defaultDayId).toBe("d1");
    expect(view.helpers).toEqual({
      me: {
        meepleId: "me",
        profilePictureUrl: "https://blob.example/alex.jpg",
        isOwn: true,
      },
      g1: { meepleId: null, profilePictureUrl: null, isOwn: false },
    });
    expect(
      view.days[0].blocks.map((b) => [b.label, b.unconfirmed ?? false]),
    ).toEqual([
      ["Alex", true],
      ["Sam (Gast)", false],
    ]);
  });
});
