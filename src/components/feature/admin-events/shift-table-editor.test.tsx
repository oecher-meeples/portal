import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { ShiftTableEditor } from "./shift-table-editor";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/components/feature/admin-events/shift-actions", () => ({
  createShift: vi.fn(),
  updateShift: vi.fn(),
  deleteShift: vi.fn(),
}));

afterEach(cleanup);

const days = [
  { id: "d1", date: "2026-10-10T00:00:00.000Z" },
  { id: "d2", date: "2026-10-11T00:00:00.000Z" },
  { id: "d3", date: "2026-10-12T00:00:00.000Z" },
];
const shifts = [
  {
    id: "s1",
    dayId: "d2",
    dayDate: days[1].date,
    roleId: "r1",
    roleName: "Theke",
    targetStartsAt: new Date(2026, 9, 11, 10, 0).toISOString(),
    targetEndsAt: new Date(2026, 9, 11, 14, 0).toISOString(),
    capacity: 1,
    bookings: [],
  },
];

const roles = [
  { id: "r1", name: "Theke", hasShifts: true },
  { id: "r2", name: "Aufbau", hasShifts: false },
];

function renderEditor() {
  render(
    <ShiftTableEditor
      eventId="e1"
      days={days}
      shifts={shifts}
      helperRoles={roles}
      onCancel={vi.fn()}
      onSaved={vi.fn()}
    />,
  );
}

describe("ShiftTableEditor", () => {
  it("shows every day as a group, empty ones with a placeholder", () => {
    renderEditor();

    expect(screen.getAllByRole("region")).toHaveLength(3);
    expect(screen.getAllByText("Noch keine Schicht angelegt.")).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Schicht" })).toHaveLength(3);
    expect(screen.queryByLabelText("Tag")).toBeNull();
  });

  it("adds a row inside the clicked day's group", () => {
    renderEditor();
    const group = screen.getAllByRole("region")[2];

    fireEvent.click(within(group).getByRole("button", { name: "Schicht" }));

    expect(within(group).getAllByLabelText("Stellenzahl")).toHaveLength(1);
    expect(
      within(screen.getAllByRole("region")[1]).getAllByLabelText("Stellenzahl"),
    ).toHaveLength(1);
  });

  it("hides the Stellenzahl for roles without shift planning (#827)", () => {
    renderEditor();
    expect(screen.queryAllByLabelText("Stellenzahl")).toHaveLength(1);

    fireEvent.change(screen.getByLabelText("Rolle"), {
      target: { value: "r2" },
    });
    expect(screen.queryAllByLabelText("Stellenzahl")).toHaveLength(0);

    fireEvent.change(screen.getByLabelText("Rolle"), {
      target: { value: "r1" },
    });
    expect(screen.queryAllByLabelText("Stellenzahl")).toHaveLength(1);
  });
});

describe("ShiftTableEditor — Öffnungszeit ±1 h (#920)", () => {
  // Öffnungszeit 10:00–22:00 Berlin (MESZ) → erlaubt 09:00–23:00
  const openDay = {
    id: "d9",
    date: "2026-10-10T00:00:00.000Z",
    startsAt: "2026-10-10T08:00:00.000Z",
    endsAt: "2026-10-10T20:00:00.000Z",
  };
  const outside = {
    ...shifts[0],
    id: "s9",
    dayId: "d9",
    dayDate: openDay.date,
    targetStartsAt: "2026-10-10T05:00:00.000Z", // 07:00 Berlin
    targetEndsAt: "2026-10-10T21:30:00.000Z", // 23:30 Berlin
  };

  function renderOpenDay() {
    render(
      <ShiftTableEditor
        eventId="e1"
        days={[openDay]}
        shifts={[outside]}
        helperRoles={roles}
        onCancel={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
  }

  it("clamps shifts outside the bounds on load and warns below the slider", () => {
    renderOpenDay();

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Auf die Öffnungszeit gekürzt: 09:00 – 23:00",
    );
  });

  it("limits the slider to opening hours ±1 h", () => {
    renderOpenDay();

    const [from, to] = screen.getAllByRole("slider");
    expect(from).toHaveAttribute("min", "540");
    expect(to).toHaveAttribute("max", "1380");
  });

  it("removes the warning once the shift is adjusted", () => {
    renderOpenDay();

    fireEvent.change(screen.getAllByRole("slider")[0], {
      target: { value: "600" },
    });

    expect(screen.queryByRole("alert")).toBeNull();
  });
});
