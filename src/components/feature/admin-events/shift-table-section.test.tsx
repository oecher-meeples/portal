import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

function planShift(bookings: [number, number][]) {
  return {
    ...listShift(0, 2),
    roleName: "Bring & Buy",
    capacity: 2,
    storedCapacity: 2,
    bookings: bookings.map(([from, to]) => ({
      confirmedAt: null,
      startsAt: new Date(Date.UTC(2026, 9, 10, from)),
      endsAt: new Date(Date.UTC(2026, 9, 10, to)),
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
      shiftSizeMinutes={120}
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

describe("ShiftTableSection — Füllstand in Zeit-Slots (#966)", () => {
  it("counts covered slots against slots × capacity", () => {
    renderSection(
      planShift([
        [8, 12],
        [8, 10],
      ]),
    );

    expect(
      screen.getByLabelText("3 von 4 Zeit-Slots besetzt"),
    ).toHaveTextContent("3 / 4");
    expect(screen.getAllByRole("row")[1]).not.toHaveAttribute(
      "data-target-reached",
    );
    expect(screen.queryByLabelText("Lücke")).not.toBeInTheDocument();
  });

  it("tints the row green without a warning once every slot is staffed", () => {
    renderSection(
      planShift([
        [8, 12],
        [8, 12],
      ]),
    );

    expect(
      screen.getByLabelText("4 von 4 Zeit-Slots besetzt"),
    ).toHaveTextContent("4 / 4");
    expect(screen.getAllByRole("row")[1]).toHaveAttribute(
      "data-target-reached",
      "true",
    );
    expect(screen.queryByText("voll")).not.toBeInTheDocument();
  });
});

describe("ShiftTableSection — Filter „Unvollständige“ (#975)", () => {
  function renderFiltered(shift: ReturnType<typeof listShift>) {
    renderSection(shift);
    fireEvent.change(screen.getByLabelText("Füllstand"), {
      target: { value: "unvollstaendig" },
    });
  }

  it("hides a list role whose target is reached or exceeded", () => {
    renderFiltered(listShift(22, 15));

    expect(
      screen.queryByRole("cell", { name: "Aufbau" }),
    ).not.toBeInTheDocument();
  });

  it("keeps a list role below its target", () => {
    renderFiltered(listShift(14, 15));

    expect(screen.getByRole("cell", { name: "Aufbau" })).toBeInTheDocument();
  });

  it("keeps a legacy list role without a target", () => {
    renderFiltered(listShift(30, 0));

    expect(screen.getByRole("cell", { name: "Aufbau" })).toBeInTheDocument();
  });

  it("hides a planned shift with every slot staffed", () => {
    renderFiltered(
      planShift([
        [8, 12],
        [8, 12],
      ]) as never,
    );

    expect(
      screen.queryByRole("cell", { name: "Bring & Buy" }),
    ).not.toBeInTheDocument();
  });
});
