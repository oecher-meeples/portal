import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { useState } from "react";
import { ShiftTableEditor as BareEditor } from "./shift-table-editor";
import { NO_SHIFT_FILTERS, type ShiftFilters } from "./shift-filter-bar";
import {
  deleteShift,
  updateShift,
} from "@/components/feature/admin-events/shift-actions";

/** Hält den Filterzustand wie `ShiftTableSection` (#919). */
function ShiftTableEditor(
  props: Omit<
    React.ComponentProps<typeof BareEditor>,
    "filters" | "onFiltersChange"
  >,
) {
  const [filters, setFilters] = useState<ShiftFilters>(NO_SHIFT_FILTERS);
  return (
    <BareEditor {...props} filters={filters} onFiltersChange={setFilters} />
  );
}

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
    // nur der Tag-Filter, keine Tag-Auswahl je Zeile
    expect(screen.getAllByLabelText("Tag")).toHaveLength(1);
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

  it("labels the field Zielwert (default 15) for roles without shift planning (#913)", () => {
    renderEditor();
    expect(screen.queryAllByLabelText("Stellenzahl")).toHaveLength(1);

    const rowRole = () => screen.getAllByLabelText("Rolle")[1];
    fireEvent.change(rowRole(), { target: { value: "r2" } });
    expect(screen.queryAllByLabelText("Stellenzahl")).toHaveLength(0);
    expect(screen.getByLabelText("Zielwert")).toHaveValue(15);

    fireEvent.change(rowRole(), { target: { value: "r1" } });
    expect(screen.getByLabelText("Stellenzahl")).toHaveValue(1);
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

describe("ShiftTableEditor — Filter (#919)", () => {
  const twoDays = [
    { id: "d1", date: "2026-10-10T00:00:00.000Z" },
    { id: "d2", date: "2026-10-11T00:00:00.000Z" },
  ];
  const twoShifts = [
    { ...shifts[0], id: "a", dayId: "d1", dayDate: twoDays[0].date },
    { ...shifts[0], id: "b", dayId: "d2", dayDate: twoDays[1].date },
  ];

  function renderTwoDays() {
    render(
      <ShiftTableEditor
        eventId="e1"
        days={twoDays}
        shifts={twoShifts}
        helperRoles={roles}
        onCancel={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
  }

  it("shows the filter bar and hides other days; × resets the filter", () => {
    renderTwoDays();
    expect(screen.getAllByRole("region")).toHaveLength(2);

    fireEvent.change(screen.getByLabelText("Tag"), { target: { value: "d1" } });
    expect(screen.getAllByRole("region")).toHaveLength(1);

    fireEvent.click(
      screen.getByRole("button", { name: "Tag-Filter zurücksetzen" }),
    );
    expect(screen.getAllByRole("region")).toHaveLength(2);
    expect(
      screen.queryByRole("button", { name: "Tag-Filter zurücksetzen" }),
    ).toBeNull();
  });

  it("does not delete or change hidden shifts when saving with an active filter", async () => {
    vi.mocked(updateShift).mockResolvedValue({ success: true } as never);
    renderTwoDays();
    fireEvent.change(screen.getByLabelText("Tag"), { target: { value: "d1" } });

    fireEvent.click(screen.getAllByRole("button", { name: "Speichern" })[0]);
    await vi.waitFor(() => expect(updateShift).toHaveBeenCalled());

    expect(deleteShift).not.toHaveBeenCalled();
    // beide Schichten (auch die ausgeblendete) werden unverändert geschrieben
    expect(vi.mocked(updateShift).mock.calls.map(([id]) => id)).toEqual([
      "a",
      "b",
    ]);
  });

  it("offers the actions twice (top and bottom) and + Schicht in the day row", () => {
    renderTwoDays();

    expect(screen.getAllByRole("button", { name: "Speichern" })).toHaveLength(
      2,
    );
    expect(screen.getAllByRole("button", { name: "Abbrechen" })).toHaveLength(
      2,
    );
    const header = screen.getAllByRole("heading", { level: 3 })[0]
      .parentElement!;
    expect(
      within(header).getByRole("button", { name: "Schicht" }),
    ).toBeInTheDocument();
  });
});

describe("ShiftTableEditor — ungültige Buchungen (#974)", () => {
  function renderWithBooking(endHour: number) {
    render(
      <ShiftTableEditor
        eventId="e1"
        days={days}
        shifts={[
          {
            ...shifts[0],
            bookings: [
              {
                confirmedAt: null,
                startsAt: new Date(2026, 9, 11, 10, 0),
                endsAt: new Date(2026, 9, 11, endHour, 0),
              },
            ],
          },
        ]}
        helperRoles={roles}
        onCancel={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
  }

  it("warns above the slider when a booking reaches past the target period", () => {
    renderWithBooking(16);

    expect(screen.getByText("1 ungültige Schichtbuchung")).toBeInTheDocument();
  });

  it("shows no warning while every booking lies inside", () => {
    renderWithBooking(14);

    expect(screen.queryByText(/ungültige Schichtbuchung/)).toBeNull();
  });
});
