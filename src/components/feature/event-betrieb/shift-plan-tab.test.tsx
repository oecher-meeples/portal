import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { buildExportDays } from "@/lib/events/shift-plan-export";
import { ShiftPlanTab } from "./shift-plan-tab";

vi.mock("@/lib/members/contact-dialog", () => ({
  fetchContactDialogMeeple: vi.fn(),
}));

afterEach(cleanup);

const at = (day: number, hour: number) =>
  new Date(Date.UTC(2027, 4, day, hour));

const shift = (dayId: string, day: number, roleId: string, capacity = 1) => ({
  dayId,
  roleId,
  roleName: roleId,
  capacity,
  targetStartsAt: at(day, 10),
  targetEndsAt: at(day, 12),
});

const booking = (
  dayId: string,
  day: number,
  roleId: string,
  helperId: string,
  unconfirmed = false,
) => ({
  dayId,
  roleId,
  helperId,
  name: helperId,
  startsAt: at(day, 10),
  endsAt: at(day, 12),
  slotIndex: null,
  unconfirmed,
});

const days = buildExportDays(
  [
    { id: "d1", date: at(8, 0) },
    { id: "d2", date: at(9, 0) },
  ],
  [
    shift("d1", 8, "Theke"),
    shift("d1", 8, "Aufbau", 0),
    shift("d2", 9, "Kasse"),
  ],
  [
    booking("d1", 8, "Theke", "Alex"),
    booking("d1", 8, "Aufbau", "Sam", true),
    booking("d2", 9, "Kasse", "Kim"),
  ],
);

const helper = (meepleId: string | null, isOwn = false) => ({
  meepleId,
  profilePictureUrl: null,
  isOwn,
});

const helpers = {
  Alex: helper("Alex", true),
  Sam: helper(null),
  Kim: helper("Kim"),
};

describe("ShiftPlanTab (#1032)", () => {
  it("shows grid and list roles of the preselected day and switches days", () => {
    render(<ShiftPlanTab days={days} helpers={helpers} defaultDayId="d1" />);

    expect(screen.getByText("Theke")).toBeTruthy();
    expect(screen.getByText("Aufbau")).toBeTruthy();
    expect(screen.queryByText("Kim")).toBeNull();

    fireEvent.change(screen.getByLabelText("Tag wählen"), {
      target: { value: "d2" },
    });
    expect(screen.getByText("Kim")).toBeTruthy();
    expect(screen.queryByText("Alex")).toBeNull();
  });

  it("marks own and unconfirmed entries and offers contact only for meeples", () => {
    render(<ShiftPlanTab days={days} helpers={helpers} defaultDayId="d1" />);

    expect(screen.getByText("Du")).toBeTruthy();
    expect(screen.getByText("offen")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Alex/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Sam/ })).toBeNull();
  });

  it("explains an event without shifts", () => {
    render(<ShiftPlanTab days={[]} helpers={{}} defaultDayId={null} />);
    expect(screen.getByText(/noch keine Schichten/)).toBeTruthy();
  });
});
