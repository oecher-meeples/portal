import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { EventDayTimeForm } from "@/components/feature/admin-events/event-day-time-form";
import { timeInputValue } from "@/components/ui/time-picker";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/components/feature/admin-events/event-day-actions", () => ({
  updateEventDayTimes: vi.fn(),
}));

afterEach(cleanup);

// #459: neue Tage kommen ohne Zeiten — 10:00–22:00 (#811) statt leerer Felder vorbelegt.
describe("EventDayTimeForm — Öffnungszeiten-Vorbelegung (#459)", () => {
  it("defaults the fields to 10:00–22:00 for a day without saved times", () => {
    render(
      <EventDayTimeForm
        day={{
          id: "day-1",
          date: "2026-10-10T00:00:00.000Z",
          startsAt: null,
          endsAt: null,
        }}
        editing
      />,
    );

    expect(screen.getByLabelText("Beginn")).toHaveValue("10:00");
    expect(screen.getByLabelText("Ende")).toHaveValue("22:00");
  });

  it("keeps already-saved times unchanged", () => {
    const startsAt = "2026-10-10T09:00:00.000Z";
    const endsAt = "2026-10-10T17:30:00.000Z";

    render(
      <EventDayTimeForm
        day={{
          id: "day-1",
          date: "2026-10-10T00:00:00.000Z",
          startsAt,
          endsAt,
        }}
        editing
      />,
    );

    // timeInputValue() rechnet in die lokale Zeitzone des Testlaufs um —
    // hier gegen dieselbe Funktion verglichen statt gegen einen
    // zeitzonenabhängigen Literal-String.
    expect(screen.getByLabelText("Beginn")).toHaveValue(
      timeInputValue(startsAt),
    );
    expect(screen.getByLabelText("Ende")).toHaveValue(timeInputValue(endsAt));
  });
});

describe("EventDayTimeForm — Schreibschutz", () => {
  const day = {
    id: "day-1",
    date: "2026-10-10T00:00:00.000Z",
    startsAt: null,
    endsAt: null,
  };

  it("is readonly and has no sliders outside the edit mode", () => {
    render(<EventDayTimeForm day={day} editing={false} />);

    expect(screen.getByLabelText("Beginn")).toBeDisabled();
    expect(screen.getByLabelText("Ende")).toBeDisabled();
    expect(screen.queryByRole("slider")).toBeNull();
  });
});

describe("EventDayTimeForm — Regler (#691)", () => {
  const day = {
    id: "day-1",
    date: "2026-10-10T00:00:00.000Z",
    startsAt: null,
    endsAt: null,
  };

  it("renders a two-thumb slider that mirrors the time fields", () => {
    render(<EventDayTimeForm day={day} editing />);

    expect(screen.getByRole("slider", { name: "Beginn-Regler" })).toHaveValue(
      "600",
    );
    expect(screen.getByRole("slider", { name: "Ende-Regler" })).toHaveValue(
      "1320",
    );
  });

  it("updates the time field and saves when the slider is moved", async () => {
    const { updateEventDayTimes } =
      await import("@/components/feature/admin-events/event-day-actions");
    render(<EventDayTimeForm day={day} editing />);

    const end = screen.getByRole("slider", { name: "Ende-Regler" });
    fireEvent.keyDown(end, { key: "ArrowRight" });

    expect(screen.getByLabelText("Ende")).toHaveValue("22:15");
    expect(updateEventDayTimes).toHaveBeenCalledTimes(1);
  });
});
