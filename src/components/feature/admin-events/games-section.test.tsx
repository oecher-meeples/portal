import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
const createEventShelf = vi.fn();
vi.mock("@/components/feature/admin-events/games-actions", () => ({
  createEventShelf: (...args: unknown[]) => createEventShelf(...args),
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
    render(<GamesSection eventId="e" tree={{ root, attached: [] }} />);
    expect(screen.getByText(/Noch keine Regale/)).toBeInTheDocument();
    expect(screen.getByText("OM-BOX-0007")).toBeInTheDocument();
  });

  it("marks created and relocated units", () => {
    render(
      <GamesSection
        eventId="e"
        tree={{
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
    render(<GamesSection eventId="e" tree={{ root, attached: [] }} />);

    await user.click(screen.getByRole("button", { name: "Regal anlegen" }));
    await user.type(screen.getByLabelText(/Label/), "Regal A");
    await user.click(
      screen.getAllByRole("button", { name: "Regal anlegen" }).at(-1)!,
    );

    expect(createEventShelf).toHaveBeenCalledWith("e", "Regal A");
  });

  it("explains a missing event unit", () => {
    render(<GamesSection eventId="e" tree={null} />);
    expect(screen.getByText(/Event-Einheit entsteht/)).toBeInTheDocument();
  });
});
