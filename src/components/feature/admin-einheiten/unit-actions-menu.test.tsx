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
  retireStorageUnit: vi.fn(),
  updateStorageUnit: vi.fn(),
  assignStorageUnitKeeper: vi.fn(),
}));

const { UnitActionsMenu } = await import("./unit-actions-menu");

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

describe("UnitActionsMenu (#1031, #1040)", () => {
  function openMenu(gameCount: number, isEvent = false) {
    render(
      <UnitActionsMenu
        unit={{
          id: "a",
          code: "OM-BOX-0001",
          label: "A",
          locationNote: "Keller",
          category: null,
          keeperMeepleId: null,
          keeperName: null,
          keeperInheritedFrom: null,
          gameCount,
          isEvent,
          kind: isEvent ? "EVENT" : "BOX",
          locked: false,
          acceptsGames: true,
        }}
        context={{
          moveOptions: units,
          eventTargets: [],
          keeperOptions: [],
          selfMeepleId: "me",
        }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Aktionen/ }));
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

  it("heads the move actions with „Umlagern“", async () => {
    openMenu(0);

    expect(await screen.findByText("Umlagern")).toBeInTheDocument();
  });

  it("opens the edit dialog with the current values", async () => {
    openMenu(0);

    fireEvent.click(await screen.findByText("Bearbeiten …"));

    expect(await screen.findByLabelText("Ortsangabe")).toHaveValue("Keller");
  });

  it("opens the keeper dialog", async () => {
    openMenu(0);

    fireEvent.click(await screen.findByText("Verwahrer zuweisen …"));

    expect(
      await screen.findByText("Aktuell kein Verwahrer."),
    ).toBeInTheDocument();
  });

  it("offers only content moves for an event unit", async () => {
    openMenu(2, true);

    expect(
      await screen.findByText("Nur Inhalt umlagern …"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Einheit verschieben …")).toBeNull();
    expect(screen.queryByText("Bearbeiten …")).toBeNull();
  });

  it("asks before retiring", async () => {
    openMenu(0);

    fireEvent.click(await screen.findByText("Stilllegen …"));

    expect(
      await screen.findByText(/Nur eine leere Einheit/),
    ).toBeInTheDocument();
  });
});
