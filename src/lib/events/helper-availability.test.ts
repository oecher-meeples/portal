import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { setHelperAvailability, clearHelperAvailability } =
  await import("./helper-availability");

const VALID_INPUT = {
  meepleId: "meeple-1",
  dayId: "day-1",
  startsAt: new Date("2026-10-10T10:00:00Z"),
  endsAt: new Date("2026-10-10T14:00:00Z"),
  roleIds: ["role-theke"],
};

describe("setHelperAvailability", () => {
  beforeEach(() => {
    prismaMock.eventDay.findUnique.mockResolvedValue({
      event: { visibility: "INTERNAL", helperPhase: "SEEKING" },
      shifts: [],
    } as never);
  });

  it("rejects an end before or equal to the start", async () => {
    const result = await setHelperAvailability({
      ...VALID_INPUT,
      endsAt: VALID_INPUT.startsAt,
    });

    expect(result).toEqual({
      error: "Das Ende muss nach dem Beginn liegen.",
    });
    expect(prismaMock.helperAvailability.upsert).not.toHaveBeenCalled();
  });

  it("rejects an empty role selection", async () => {
    const result = await setHelperAvailability({ ...VALID_INPUT, roleIds: [] });

    expect(result).toEqual({
      error: "Bitte mindestens eine Rolle auswählen.",
    });
    expect(prismaMock.helperAvailability.upsert).not.toHaveBeenCalled();
  });

  describe("comment (#700)", () => {
    beforeEach(() => {
      prismaMock.helperAvailability.upsert.mockResolvedValue({} as never);
    });

    it("rejects a comment over 250 characters", async () => {
      const result = await setHelperAvailability({
        ...VALID_INPUT,
        comment: "x".repeat(251),
      });

      expect(result).toEqual({
        error: "Der Kommentar darf höchstens 250 Zeichen lang sein.",
      });
      expect(prismaMock.helperAvailability.upsert).not.toHaveBeenCalled();
    });

    it("stores a trimmed comment and null for an empty one", async () => {
      await setHelperAvailability({ ...VALID_INPUT, comment: "  ab 10 Uhr " });
      expect(prismaMock.helperAvailability.upsert).toHaveBeenLastCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({ comment: "ab 10 Uhr" }),
          update: expect.objectContaining({ comment: "ab 10 Uhr" }),
        }),
      );

      await setHelperAvailability({ ...VALID_INPUT, comment: "   " });
      expect(prismaMock.helperAvailability.upsert).toHaveBeenLastCalledWith(
        expect.objectContaining({
          update: expect.objectContaining({ comment: null }),
        }),
      );
    });

    it("leaves an existing comment untouched when none is passed", async () => {
      await setHelperAvailability(VALID_INPUT);
      const call = prismaMock.helperAvailability.upsert.mock.calls.at(-1)![0];
      expect(call.update).not.toHaveProperty("comment");
    });
  });

  describe("shift-time bounds (#674)", () => {
    const shifts = [
      {
        targetStartsAt: new Date("2026-10-10T10:00:00Z"),
        targetEndsAt: new Date("2026-10-10T14:00:00Z"),
      },
    ];
    beforeEach(() => {
      prismaMock.eventDay.findUnique.mockResolvedValue({
        event: { visibility: "INTERNAL", helperPhase: "SEEKING" },
        shifts,
      } as never);
      prismaMock.helperAvailability.upsert.mockResolvedValue({} as never);
    });

    it("accepts availability exactly on the shift bounds", async () => {
      const result = await setHelperAvailability(VALID_INPUT);

      expect(result).toEqual({ success: true });
    });

    it("rejects availability outside the shift bounds", async () => {
      const result = await setHelperAvailability({
        ...VALID_INPUT,
        endsAt: new Date("2026-10-10T15:00:00Z"),
      });

      expect(result).toHaveProperty("error");
      expect(prismaMock.helperAvailability.upsert).not.toHaveBeenCalled();
    });

    it("names the bounds in Berlin time, not server time (#930)", async () => {
      // 10:00–14:00 UTC = 12:00–16:00 MESZ
      const result = await setHelperAvailability({
        ...VALID_INPUT,
        endsAt: new Date("2026-10-10T15:00:00Z"),
      });

      expect(result).toEqual({
        error: expect.stringContaining("(12:00–16:00)"),
      });
    });

    it("uses opening hours ±1 h instead of shift times when set (#932)", async () => {
      prismaMock.eventDay.findUnique.mockResolvedValue({
        event: { visibility: "INTERNAL", helperPhase: "SEEKING" },
        date: new Date("2026-10-10T00:00:00Z"),
        startsAt: new Date("2026-10-10T08:00:00Z"), // 10:00 MESZ
        endsAt: new Date("2026-10-10T20:00:00Z"), // 22:00 MESZ
        shifts,
      } as never);
      prismaMock.helperAvailability.upsert.mockResolvedValue({} as never);

      const inside = await setHelperAvailability({
        ...VALID_INPUT,
        startsAt: new Date("2026-10-10T07:00:00Z"), // 09:00 Berlin
        endsAt: new Date("2026-10-10T21:00:00Z"), // 23:00 Berlin
      });
      const outside = await setHelperAvailability({
        ...VALID_INPUT,
        endsAt: new Date("2026-10-10T21:15:00Z"),
      });

      expect(inside).toEqual({ success: true });
      expect(outside).toEqual({
        error: expect.stringContaining("Öffnungszeit des Tages (±1 h"),
      });
    });

    it("applies no bound on a day without shifts", async () => {
      prismaMock.eventDay.findUnique.mockResolvedValue({
        event: { visibility: "INTERNAL", helperPhase: "SEEKING" },
        shifts: [],
      } as never);

      const result = await setHelperAvailability({
        ...VALID_INPUT,
        endsAt: new Date("2026-10-10T23:00:00Z"),
      });

      expect(result).toEqual({ success: true });
    });
  });

  it("upserts on (meepleId, dayId), replacing prior role choices", async () => {
    prismaMock.helperAvailability.upsert.mockResolvedValue({} as never);

    const result = await setHelperAvailability({
      ...VALID_INPUT,
      roleIds: ["role-theke", "role-kasse"],
    });

    expect(result).toEqual({ success: true });
    expect(prismaMock.helperAvailability.upsert).toHaveBeenCalledWith({
      where: {
        meepleId_dayId: { meepleId: "meeple-1", dayId: "day-1" },
      },
      create: {
        meepleId: "meeple-1",
        dayId: "day-1",
        startsAt: VALID_INPUT.startsAt,
        endsAt: VALID_INPUT.endsAt,
        roles: {
          create: [{ roleId: "role-theke" }, { roleId: "role-kasse" }],
        },
      },
      update: {
        startsAt: VALID_INPUT.startsAt,
        endsAt: VALID_INPUT.endsAt,
        roles: {
          deleteMany: {},
          create: [{ roleId: "role-theke" }, { roleId: "role-kasse" }],
        },
      },
    });
  });

  it("rejects an unknown day", async () => {
    prismaMock.eventDay.findUnique.mockResolvedValue(null);

    const result = await setHelperAvailability(VALID_INPUT);

    expect(result).toEqual({ error: "Tag nicht gefunden." });
    expect(prismaMock.helperAvailability.upsert).not.toHaveBeenCalled();
  });

  it("rejects an Entwurf-Event in the planning phase", async () => {
    prismaMock.eventDay.findUnique.mockResolvedValue({
      event: { visibility: "DRAFT", helperPhase: "PLANNING" },
      shifts: [],
    } as never);

    const result = await setHelperAvailability(VALID_INPUT);

    expect(result).toEqual({
      error: "Für dieses Event ist die Helferplanung noch nicht freigegeben.",
    });
    expect(prismaMock.helperAvailability.upsert).not.toHaveBeenCalled();
  });

  it("allows an Entwurf-Event once the SEEKING phase is set — recruiting may start before release", async () => {
    prismaMock.eventDay.findUnique.mockResolvedValue({
      event: { visibility: "DRAFT", helperPhase: "SEEKING" },
      shifts: [],
    } as never);
    prismaMock.helperAvailability.upsert.mockResolvedValue({} as never);

    const result = await setHelperAvailability(VALID_INPUT);

    expect(result).toEqual({ success: true });
  });

  it("rejects a non-Entwurf event while it is still in the planning phase (#676)", async () => {
    prismaMock.eventDay.findUnique.mockResolvedValue({
      event: { visibility: "PUBLIC", helperPhase: "PLANNING" },
      shifts: [],
    } as never);

    const result = await setHelperAvailability(VALID_INPUT);

    expect(result).toHaveProperty("error");
    expect(prismaMock.helperAvailability.upsert).not.toHaveBeenCalled();
  });

  it("allows reporting once confirmation is requested (#676, cumulative)", async () => {
    prismaMock.eventDay.findUnique.mockResolvedValue({
      event: { visibility: "INTERNAL", helperPhase: "CONFIRMATION_REQUESTED" },
      shifts: [],
    } as never);
    prismaMock.helperAvailability.upsert.mockResolvedValue({} as never);

    expect(await setHelperAvailability(VALID_INPUT)).toEqual({ success: true });
  });

  it("allows a PUBLIC event", async () => {
    prismaMock.eventDay.findUnique.mockResolvedValue({
      event: { visibility: "PUBLIC", helperPhase: "SEEKING" },
      shifts: [],
    } as never);
    prismaMock.helperAvailability.upsert.mockResolvedValue({} as never);

    const result = await setHelperAvailability(VALID_INPUT);

    expect(result).toEqual({ success: true });
  });
});

describe("clearHelperAvailability", () => {
  beforeEach(() => {
    prismaMock.helperAvailability.deleteMany.mockResolvedValue({
      count: 1,
    } as never);
  });

  it("deletes the meeple's availability for that day", async () => {
    const result = await clearHelperAvailability("meeple-1", "day-1");

    expect(result).toEqual({ success: true });
    expect(prismaMock.helperAvailability.deleteMany).toHaveBeenCalledWith({
      where: { meepleId: "meeple-1", dayId: "day-1" },
    });
  });
});
