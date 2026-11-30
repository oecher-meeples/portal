import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { getAttendingHelperGuests } = await import("./guest-area-helpers");

const NOW = new Date("2026-12-05T12:00:00Z");
const booking = (id: string, name: string) => ({ guest: { id, name } });

beforeEach(() => {
  prismaMock.boardGame.findUnique.mockResolvedValue({
    explainerWanted: true,
  } as never);
  prismaMock.shiftBooking.findMany.mockResolvedValue([]);
});

describe("getAttendingHelperGuests (#822)", () => {
  it("returns nothing for a game without 'Erklärer gesucht'", async () => {
    prismaMock.boardGame.findUnique.mockResolvedValue({
      explainerWanted: false,
    } as never);

    expect(await getAttendingHelperGuests("bg1", "e1", NOW)).toEqual([]);
    expect(prismaMock.shiftBooking.findMany).not.toHaveBeenCalled();
  });

  it("looks up guests with an explainer-role booking covering now", async () => {
    prismaMock.shiftBooking.findMany
      .mockResolvedValueOnce([
        booking("g2", "Sven"),
        booking("g1", "Andre N."),
      ] as never)
      .mockResolvedValueOnce([]);

    expect(await getAttendingHelperGuests("bg1", "e1", NOW)).toEqual([
      { guestId: "g1", name: "Andre N." },
      { guestId: "g2", name: "Sven" },
    ]);
    expect(prismaMock.shiftBooking.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({
          startsAt: { lte: NOW },
          endsAt: { gt: NOW },
          shift: {
            eventId: "e1",
            role: { grantsPermissionKey: "event:explainer" },
          },
        }),
      }),
    );
  });

  it("leaves out guests who are in another shift right now", async () => {
    prismaMock.shiftBooking.findMany
      .mockResolvedValueOnce([
        booking("g1", "Andre N."),
        booking("g2", "Sven"),
      ] as never)
      .mockResolvedValueOnce([{ guestId: "g1" }] as never);

    expect(await getAttendingHelperGuests("bg1", "e1", NOW)).toEqual([
      { guestId: "g2", name: "Sven" },
    ]);
  });

  it("lists a guest only once", async () => {
    prismaMock.shiftBooking.findMany
      .mockResolvedValueOnce([
        booking("g1", "Andre N."),
        booking("g1", "Andre N."),
      ] as never)
      .mockResolvedValueOnce([]);

    expect(await getAttendingHelperGuests("bg1", "e1", NOW)).toHaveLength(1);
  });
});
