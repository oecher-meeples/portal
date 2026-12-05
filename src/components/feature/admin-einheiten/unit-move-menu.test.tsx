import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

afterEach(cleanup);

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/components/feature/admin-einheiten/actions", () => ({
  moveUnitContents: vi.fn(),
  moveAllUnitGames: vi.fn(),
  previewUnitTreeMove: vi.fn().mockResolvedValue({
    movableCount: 4,
    skipped: [
      {
        gameCopyId: "c",
        title: "Azul",
        inventoryNumber: 7,
        reason: "ungeklärt",
      },
    ],
  }),
  setUnitParent: vi.fn(),
}));

const { UnitMoveMenu } = await import("./unit-move-menu");

const units = [
  {
    id: "a",
    code: "OM-BOX-0001",
    label: "A",
    parentUnitId: null,
    retired: false,
  },
  {
    id: "b",
    code: "OM-BOX-0002",
    label: "B",
    parentUnitId: null,
    retired: false,
  },
];

describe("UnitMoveMenu (#1031)", () => {
  function openMenu(gameCount: number) {
    render(
      <UnitMoveMenu
        unitId="a"
        units={units}
        gameCount={gameCount}
        eventTargets={[]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Umlagern/ }));
  }

  it("opens the dialog for moving the unit", async () => {
    openMenu(0);

    fireEvent.click(await screen.findByText("Einheit verschieben …"));

    expect(await screen.findByText(/samt Inhalt IN/)).toBeInTheDocument();
  });

  it("opens the dialog for moving only the contents", async () => {
    openMenu(2);

    fireEvent.click(await screen.findByText("Nur Inhalt umlagern …"));

    expect(await screen.findByText(/Spiele: 2/)).toBeInTheDocument();
  });

  it("disables moving the contents of an empty unit", async () => {
    openMenu(0);

    expect(
      await screen.findByRole("menuitem", { name: "Nur Inhalt umlagern …" }),
    ).toHaveAttribute("aria-disabled", "true");
  });

  it("previews moving all games including lower levels", async () => {
    openMenu(2);

    fireEvent.click(await screen.findByText(/Alle Spiele umlagern/));

    expect(await screen.findByText("Betroffene Spiele: 4")).toBeInTheDocument();
    expect(screen.getByText(/Azul/)).toHaveTextContent("ungeklärt");
  });
});
