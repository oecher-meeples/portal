import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/events/event-loan-actions", () => ({
  returnAllEventLoansAction: vi.fn(),
}));
import { EventInfoTab } from "./event-info-tab";
import { EventStatsTab } from "./event-stats-tab";

afterEach(cleanup);

const NOW = new Date("2027-05-10T12:00:00Z");
const at = (iso: string) => new Date(`2027-05-10T${iso}:00Z`);

describe("EventInfoTab (#723)", () => {
  it("shows the open-loan badge, duration and prediction when available", () => {
    render(
      <EventInfoTab
        eventId="event-1"
        now={NOW}
        openLoans={[
          {
            id: "l1",
            title: "Catan",
            copyLabel: "Verein #4",
            issuedAt: at("11:30"),
            predictedReturnAt: at("12:40"),
          },
          {
            id: "l2",
            title: "Azul",
            copyLabel: null,
            issuedAt: at("11:55"),
            predictedReturnAt: null,
          },
        ]}
        scanLog={[]}
      />,
    );

    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.getByText(/seit 30 min · zurück ca\./)).toBeTruthy();
    expect(screen.getByText(/seit 5 min$/)).toBeTruthy();
  });

  it("shows the empty hint and marks corrections in the scan log", () => {
    render(
      <EventInfoTab
        eventId="event-1"
        now={NOW}
        openLoans={[]}
        scanLog={[
          {
            id: "l1-in",
            title: "Catan",
            at: at("11:01"),
            direction: "in",
            meepleName: "Lea",
            correction: true,
          },
          {
            id: "l1-out",
            title: "Catan",
            at: at("11:00"),
            direction: "out",
            meepleName: "Lea",
            correction: false,
          },
        ]}
      />,
    );

    expect(screen.getByText("Gerade ist nichts ausgeliehen.")).toBeTruthy();
    expect(screen.getByText("rein")).toBeTruthy();
    expect(screen.getByText("raus")).toBeTruthy();
    expect(screen.getAllByText("Korrektur")).toHaveLength(1);
  });
});

describe("EventStatsTab (#724)", () => {
  const summary = { total: 5, open: 2, distinctTitles: 3 };
  const titles = [
    { id: "a", title: "Azul", imageUrl: null },
    { id: "b", title: "Catan", imageUrl: null },
    { id: "c", title: "Dixit", imageUrl: null },
  ];

  it("shows the three key figures", () => {
    render(<EventStatsTab summary={summary} titles={titles} />);

    expect(screen.getByText("Ausleihen gesamt")).toBeTruthy();
    expect(screen.getByText("5")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
  });

  it("opens the title list from the distinct-games tile", async () => {
    render(<EventStatsTab summary={summary} titles={titles} />);

    screen
      .getByRole("button", { name: "Unterschiedliche Spiele anzeigen" })
      .click();

    expect(await screen.findByText("Azul")).toBeTruthy();
    expect(screen.getByText("Catan")).toBeTruthy();
    expect(screen.getByText("Dixit")).toBeTruthy();
  });
});
