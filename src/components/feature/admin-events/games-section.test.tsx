import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
const createEventShelf = vi.fn();
const cleanupEventGames = vi.fn();
vi.mock("@/components/feature/admin-events/games-actions", () => ({
  createEventShelf: (...args: unknown[]) => createEventShelf(...args),
  cleanupEventGames: (...args: unknown[]) => cleanupEventGames(...args),
}));

const { GamesSection } = await import("./games-section");

const root = {
  id: "unit-event",
  code: "OM-BOX-0007",
  label: "Spieletag · 2027-05-20",
  kind: "EVENT" as const,
  parentUnitId: null,
  createdForEvent: false,
  copyCount: 4,
  depth: 0,
};

afterEach(cleanup);

describe("GamesSection (#756)", () => {
  it("shows the empty state without attached units", () => {
    render(
      <GamesSection
        eventId="e"
        tree={{ retired: false, root, attached: [] }}
      />,
    );
    expect(screen.getByText(/Noch keine Regale/)).toBeInTheDocument();
    expect(screen.getByText("OM-BOX-0007")).toBeInTheDocument();
  });

  it("marks created and relocated units", () => {
    render(
      <GamesSection
        eventId="e"
        tree={{
          retired: false,
          root,
          attached: [
            {
              ...root,
              id: "a",
              code: "OM-SHELF-0001",
              label: "Neu",
              kind: "SHELF",
              parentUnitId: "unit-event",
              createdForEvent: true,
              copyCount: 1,
              depth: 1,
            },
            {
              ...root,
              id: "b",
              code: "OM-SHELF-0002",
              label: "Dauer",
              kind: "SHELF",
              parentUnitId: "unit-event",
              depth: 1,
            },
          ],
        }}
      />,
    );
    expect(screen.getByText(/für dieses Event angelegt/)).toBeInTheDocument();
    expect(screen.getByText(/· umgelagert ·/)).toBeInTheDocument();
  });

  it("creates a shelf via the dialog", async () => {
    createEventShelf.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    render(
      <GamesSection
        eventId="e"
        tree={{ retired: false, root, attached: [] }}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Regal anlegen" }));
    await user.type(screen.getByLabelText(/Label/), "Regal A");
    await user.click(
      screen.getAllByRole("button", { name: "Regal anlegen" }).at(-1)!,
    );

    expect(createEventShelf).toHaveBeenCalledWith("e", "Regal A");
  });

  it("links to the print page for the shelf QR codes (#758)", () => {
    render(
      <GamesSection
        eventId="e1"
        tree={{ retired: false, root, attached: [] }}
      />,
    );
    expect(
      screen.getByRole("link", { name: "Print shelf QR" }),
    ).toHaveAttribute("href", "/admin/events/e1/regal-qr");
  });

  it("disables cleanup with the reason while blocked", () => {
    render(
      <GamesSection
        eventId="e"
        tree={{ retired: false, root, attached: [] }}
        cleanupBlockedReason="Erst nach dem Ende."
      />,
    );
    expect(
      screen.getByRole("button", { name: "Event-Einheit aufräumen" }),
    ).toBeDisabled();
    expect(screen.getByText("Erst nach dem Ende.")).toBeInTheDocument();
  });

  it("cleans up with the chosen decision per event shelf", async () => {
    cleanupEventGames.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    render(
      <GamesSection
        eventId="e"
        tree={{
          retired: false,
          root,
          attached: [
            {
              ...root,
              id: "a",
              code: "OM-SHELF-0001",
              label: "Neu",
              kind: "SHELF",
              parentUnitId: "unit-event",
              createdForEvent: true,
              depth: 1,
            },
            {
              ...root,
              id: "b",
              code: "OM-SHELF-0002",
              label: "Dauer",
              kind: "SHELF",
              parentUnitId: "unit-event",
              depth: 1,
            },
          ],
        }}
      />,
    );

    await user.click(
      screen.getByRole("button", { name: "Event-Einheit aufräumen" }),
    );
    expect(screen.getByText(/wird nur abgehängt/)).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/Neu/), "delete");
    await user.click(screen.getByRole("button", { name: "Aufräumen" }));

    expect(cleanupEventGames).toHaveBeenCalledWith("e", { a: "delete" });
  });

  it("shows a note instead of actions once cleaned up", () => {
    render(
      <GamesSection eventId="e" tree={{ retired: true, root, attached: [] }} />,
    );
    expect(screen.getByText(/wurde aufgeräumt/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("explains a missing event unit", () => {
    render(<GamesSection eventId="e" tree={null} />);
    expect(
      screen.getByText(/Keine Event-Einheit vorhanden/),
    ).toBeInTheDocument();
  });
});
