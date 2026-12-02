import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ShiftTableSection } from "./shift-table-section";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/components/feature/admin-events/shift-actions", () => ({
  createShift: vi.fn(),
  updateShift: vi.fn(),
  deleteShift: vi.fn(),
  applyShiftMatrix: vi.fn(),
}));
vi.mock("@/components/feature/admin-events/actions", () => ({
  setEventHelperPhase: vi.fn(),
}));

afterEach(cleanup);

const days = [{ id: "d1", date: "2026-10-10T00:00:00.000Z" }];
const roles = [{ id: "r1", name: "Aufbau", hasShifts: false }];

function listShift(bookings: number, storedCapacity: number) {
  return {
    id: "s1",
    dayId: "d1",
    dayDate: days[0].date,
    roleId: "r1",
    roleName: "Aufbau",
    targetStartsAt: "2026-10-10T08:00:00.000Z",
    targetEndsAt: "2026-10-10T12:00:00.000Z",
    // wirksame Kapazität ist für Rollen ohne Schichtplanung 0
    capacity: 0,
    storedCapacity,
    bookings: Array.from({ length: bookings }, () => ({
      confirmedAt: null,
      startsAt: new Date("2026-10-10T08:00:00Z"),
      endsAt: new Date("2026-10-10T12:00:00Z"),
    })),
  };
}

function renderSection(shift: ReturnType<typeof listShift>) {
  render(
    <ShiftTableSection
      eventId="e1"
      helperPhase="PLANNING"
      days={days}
      shifts={[shift]}
      helperRoles={roles}
    />,
  );
}

describe("ShiftTableSection — Zielwert (#913)", () => {
  it("shows bookings / target and keeps the row neutral below the target", () => {
    renderSection(listShift(14, 15));

    expect(screen.getByLabelText("14 von Zielwert 15")).toHaveTextContent(
      "14 / 15",
    );
    expect(screen.getAllByRole("row")[1]).not.toHaveAttribute(
      "data-target-reached",
    );
  });

  it("tints the whole row when the target is reached or exceeded", () => {
    renderSection(listShift(21, 15));

    expect(screen.getAllByRole("row")[1]).toHaveAttribute(
      "data-target-reached",
      "true",
    );
  });

  it("keeps ∞ for legacy shifts without a target", () => {
    renderSection(listShift(3, 0));

    expect(screen.getByLabelText("3 von unbegrenzt")).toHaveTextContent(
      "3 / ∞",
    );
  });
});
