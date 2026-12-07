import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("@/lib/ludothek/holding-actions", () => ({
  scanListUnits: async () => [
    {
      id: "keller",
      code: "OM-E-0001",
      label: "Keller",
      parentUnitId: null,
      retired: false,
      acceptsGames: false,
      aliases: [],
    },
    {
      id: "fach-3",
      code: "OM-E-0003",
      label: "Fach 3",
      parentUnitId: "keller",
      retired: false,
      acceptsGames: true,
      aliases: ["OM-BOX-0007"],
    },
  ],
}));

vi.mock("@/components/ui/scan-search-dialog", () => ({
  ScanSearchDialog: ({ onScanned }: { onScanned: (text: string) => void }) => (
    <button type="button" onClick={() => onScanned("OM-BOX-0007")}>
      simulate-scan
    </button>
  ),
}));

const { CreateBoardGameLocationField } =
  await import("./create-board-game-location-field");

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CreateBoardGameLocationField (#1121)", () => {
  it("resolves a scanned old label via its alias", async () => {
    const onResolved = vi.fn();
    render(<CreateBoardGameLocationField onResolved={onResolved} />);
    await screen.findByPlaceholderText("Einheit suchen oder scannen …");
    await new Promise((resolve) => setTimeout(resolve, 0));

    fireEvent.click(screen.getByText("simulate-scan"));

    expect(onResolved).toHaveBeenCalledWith({ unitId: "fach-3" });
  });

  it("assigns the copy to the creator", () => {
    const onResolved = vi.fn();
    render(<CreateBoardGameLocationField onResolved={onResolved} />);

    fireEvent.click(screen.getByText("Mir zuweisen"));

    expect(onResolved).toHaveBeenCalledWith({ self: true });
    expect(screen.getByText("Standort: bei dir")).toBeInTheDocument();
  });

  it("offers no way to create a new unit", () => {
    render(<CreateBoardGameLocationField onResolved={vi.fn()} />);

    expect(screen.queryByText(/neu anlegen/)).not.toBeInTheDocument();
  });
});
