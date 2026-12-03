import { describe, expect, it } from "vitest";
import { assignColumns, listBookableHelpers, planSlotDrop } from "./shift-drop";
import type { PlanBooking, PlanShift } from "./shift-plan-types";

const at = (hour: number) => new Date(Date.UTC(2026, 11, 5, hour));
const iso = (hour: number) => at(hour).toISOString();

const shift: PlanShift = {
  id: "s1",
  dayId: "d1",
  roleId: "r1",
  roleName: "Bring & Buy",
  capacity: 3,
  targetStartsAt: iso(10),
  targetEndsAt: iso(22),
};

const booking = (
  id: string,
  helperId: string,
  from: number,
  to: number,
  extra: Partial<PlanBooking> = {},
): PlanBooking => ({
  id,
  shiftId: "s1",
  roleId: "r1",
  dayId: "d1",
  helperId,
  isGuest: true,
  isFiller: false,
  displayName: helperId,
  profilePictureUrl: null,
  startsAt: iso(from),
  endsAt: iso(to),
  confirmedAt: null,
  slotIndex: null,
  availabilityStartsAt: null,
  availabilityEndsAt: null,
  ...extra,
});

const availability = { start: at(10), end: at(22) };
const plan = (bookings: PlanBooking[], from: number, to: number, who = "x") =>
  planSlotDrop({
    slot: { start: at(from), end: at(to) },
    shift,
    shifts: [shift],
    bookings,
    helperId: who,
    availability,
  });

describe("assignColumns (#816)", () => {
  it("puts consecutive bookings into the first column", () => {
    const result = assignColumns(
      [booking("a", "A", 10, 12), booking("b", "B", 12, 14)],
      3,
    );
    expect([...result.values()]).toEqual([0, 0]);
  });

  it("honours an explicit slotIndex and fills the rest leftmost", () => {
    const result = assignColumns(
      [booking("a", "A", 10, 12, { slotIndex: 1 }), booking("b", "B", 10, 12)],
      3,
    );
    expect(result.get("a")).toBe(1);
    expect(result.get("b")).toBe(0);
  });
});

describe("planSlotDrop (#816, #817)", () => {
  it("uses column 1 of a later slot, not column 2", () => {
    expect(plan([booking("a", "A", 10, 12)], 12, 14)).toEqual({ slotIndex: 0 });
  });

  it("uses the next free column when the slot is taken in column 1", () => {
    expect(plan([booking("a", "A", 10, 12)], 10, 12)).toEqual({ slotIndex: 1 });
  });

  it("allows column 2 although column 1 is full for the whole day (#817)", () => {
    const full = [10, 12, 14, 16, 18, 20].map((hour) =>
      booking(`b${hour}`, `H${hour}`, hour, hour + 2),
    );
    expect(plan(full, 12, 14, "Timofey")).toEqual({ slotIndex: 1 });
  });

  it("rejects when every column of the slot is taken", () => {
    const bookings = ["A", "B", "C"].map((who) => booking(who, who, 10, 12));
    expect(plan(bookings, 10, 12)).toEqual({
      error: "Dieser Zeitslot ist bereits voll besetzt.",
    });
  });

  it("rejects a person who is already booked in the slot, in any group", () => {
    const other = booking("a", "x", 10, 12, { shiftId: "s2", roleId: "r2" });
    expect(plan([other], 10, 12, "x")).toEqual({
      error:
        "Überschneidet sich zeitlich mit einer anderen Zuweisung dieser Person.",
    });
  });

  it("rejects a slot outside the reported availability", () => {
    expect(
      planSlotDrop({
        slot: { start: at(10), end: at(12) },
        shift,
        shifts: [shift],
        bookings: [],
        helperId: "x",
        availability: { start: at(12), end: at(20) },
      }),
    ).toEqual({
      error: "Der Zeitblock liegt außerhalb der gemeldeten Verfügbarkeit.",
    });
  });
});

describe("listBookableHelpers (#826)", () => {
  const entry = (helperId: string, roleId = "r1") => ({
    helperId,
    roleId,
    availabilityStartsAt: iso(10),
    availabilityEndsAt: iso(22),
  });
  const list = (
    pool: ReturnType<typeof entry>[],
    bookings: PlanBooking[],
    from = 10,
    to = 12,
  ) =>
    listBookableHelpers({
      slot: { start: at(from), end: at(to) },
      shift,
      shifts: [shift],
      bookings,
      pool,
    }).map((candidate) => candidate.helperId);

  it("lists helpers of the role who fit into the slot", () => {
    expect(list([entry("a"), entry("b")], [])).toEqual(["a", "b"]);
  });

  it("leaves out other roles, booked helpers and full slots", () => {
    expect(
      list(
        [entry("a"), entry("b", "r2"), entry("c")],
        [booking("x", "a", 10, 12)],
      ),
    ).toEqual(["c"]);
    const full = ["x", "y", "z"].map((who) => booking(who, who, 10, 12));
    expect(list([entry("a")], full)).toEqual([]);
  });
});
