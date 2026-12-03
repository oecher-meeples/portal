import { describe, expect, it } from "vitest";
import { planBookingMerge, type MergeBlock } from "./shift-booking-merge";

const at = (hour: number) => new Date(Date.UTC(2026, 11, 5, hour));
const block = (
  id: string,
  from: number,
  to: number,
  confirmed = false,
): MergeBlock => ({
  id,
  startsAt: at(from),
  endsAt: at(to),
  confirmedAt: confirmed ? at(1) : null,
});
const placed = (from: number, to: number, id: string | null = null) => ({
  id,
  startsAt: at(from),
  endsAt: at(to),
  confirmed: false,
});

describe("planBookingMerge (#972)", () => {
  it("returns null without an adjacent block", () => {
    expect(planBookingMerge(placed(12, 14), [block("a", 8, 10)])).toBeNull();
    expect(planBookingMerge(placed(12, 14), [])).toBeNull();
  });

  it("extends the earlier block over a new block placed right after it", () => {
    const plan = planBookingMerge(placed(12, 14), [block("a", 10, 12)]);

    expect(plan).toMatchObject({
      survivorId: "a",
      startsAt: at(10),
      endsAt: at(14),
      deleteIds: [],
    });
  });

  it("keeps the earlier block when a block is moved right before another", () => {
    const plan = planBookingMerge(placed(8, 10, "moved"), [block("b", 10, 12)]);

    expect(plan).toMatchObject({
      survivorId: "moved",
      startsAt: at(8),
      endsAt: at(12),
      deleteIds: ["b"],
    });
  });

  it("merges across both neighbors into the earliest block", () => {
    const plan = planBookingMerge(placed(12, 14, "p"), [
      block("a", 10, 12),
      block("c", 14, 16),
    ]);

    expect(plan).toMatchObject({
      survivorId: "a",
      startsAt: at(10),
      endsAt: at(16),
    });
    expect(plan?.deleteIds.sort()).toEqual(["c", "p"]);
  });

  it("is unconfirmed unless every involved block was confirmed", () => {
    const mixed = planBookingMerge({ ...placed(12, 14), confirmed: true }, [
      block("a", 10, 12, false),
    ]);
    const all = planBookingMerge({ ...placed(12, 14), confirmed: true }, [
      block("a", 10, 12, true),
    ]);
    const placedUnconfirmed = planBookingMerge(placed(12, 14), [
      block("a", 10, 12, true),
    ]);

    expect(mixed?.confirmedAt).toBeNull();
    expect(all?.confirmedAt).toEqual(at(1));
    expect(placedUnconfirmed?.confirmedAt).toBeNull();
  });
});
