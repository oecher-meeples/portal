import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

vi.mock("@/lib/ludothek/board-game-cover-backfill", () => ({
  rehostBoardGameCoverBatch: vi.fn(),
}));
vi.mock("@/components/widgets/board-game/hard-delete-dialog", () => ({
  HardDeleteDialog: () => null,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock("@/lib/ludothek/game-copies", () => ({
  requestCompletenessCheck: vi.fn(),
}));

vi.mock("@/components/ui/scan-search-dialog", () => ({
  ScanSearchDialog: ({ onScanned }: { onScanned: (text: string) => void }) => (
    <button type="button" onClick={() => onScanned("4001504311892")}>
      simulate-scan
    </button>
  ),
}));

vi.mock("@/components/widgets/board-game/create-board-game-dialog", () => ({
  CreateBoardGameDialog: () => null,
}));
vi.mock(
  "@/components/widgets/board-game/bulk-import-board-games-dialog",
  () => ({
    BulkImportBoardGamesDialog: () => null,
  }),
);
vi.mock("@/components/widgets/board-game/edit-board-game-dialog", () => ({
  EditBoardGameDialog: () => null,
}));
vi.mock("@/components/widgets/game-holding/game-actions-menu", () => ({
  GameActionsMenu: () => null,
}));
vi.mock("@/components/widgets/board-game/merge-board-game-dialog", () => ({
  MergeBoardGameDialog: () => null,
}));
vi.mock("@/components/feature/admin-bestand/bestand-export-button", () => ({
  BestandExportButton: () => <div>csv-export-dialog</div>,
}));

vi.mock("@/components/widgets/board-game/hard-delete-dialog", () => ({
  HardDeleteDialog: ({ kind, id }: { kind: string; id: string }) => (
    <div>
      delete-{kind}-{id}
    </div>
  ),
}));

const { AdminBestandView } = await import("./admin-bestand-view");

const games = [
  {
    id: "1",
    boardGameId: "bg-1",
    boardGameSlug: "catan",
    title: "Catan",
    secondaryTitle: null,
    eans: ["4001504311892"],
    status: "ACTIVE" as const,
    needsCompletenessCheck: false,
    lastCheckedAt: null,
    lastCheckedAtMs: null,
    archivedReason: null,
    zustand: "frei" as const,
    isUnconfirmed: false,
    locationChain: "Regal A",
    responsibleName: null,
    unitChain: "Regal A",
    responsibleContactMeeple: null,
    bggId: 13,
    minPlayers: 3,
    maxPlayers: 4,
    playTimeMinutes: 90,
    weight: 2.3,
    averageRating: 8.1,
    imageUrl: null,
    description: null,
    mechanics: [],
    categories: [],
    condition: null,
    inventoryNumber: null,
    valueCents: null,
    acquiredOn: null,
    versionId: null,
    displayLanguage: null,
    explainerVideoUrl: null,
    alternateNames: [],
    kind: "BOARDGAME" as const,
    languageDependence: null,
    ruleBookLanguages: [],
    publisher: [],
    author: [],
    illustrator: [],
    yearPublished: null,
    editionLanguages: [],
    traits: [],
    notes: null,
  },
  {
    id: "2",
    boardGameId: "bg-2",
    boardGameSlug: "carcassonne",
    title: "Carcassonne",
    secondaryTitle: null,
    eans: [],
    status: "ACTIVE" as const,
    needsCompletenessCheck: false,
    lastCheckedAt: null,
    lastCheckedAtMs: null,
    archivedReason: null,
    zustand: "frei" as const,
    isUnconfirmed: false,
    locationChain: "Regal B",
    responsibleName: null,
    unitChain: "Regal B",
    responsibleContactMeeple: null,
    bggId: null,
    minPlayers: 2,
    maxPlayers: 5,
    playTimeMinutes: 45,
    weight: 1.8,
    averageRating: null,
    imageUrl: null,
    description: null,
    mechanics: [],
    categories: [],
    condition: null,
    inventoryNumber: null,
    valueCents: null,
    acquiredOn: null,
    versionId: null,
    displayLanguage: null,
    explainerVideoUrl: null,
    alternateNames: [],
    kind: "BOARDGAME" as const,
    languageDependence: null,
    ruleBookLanguages: [],
    publisher: [],
    author: [],
    illustrator: [],
    yearPublished: null,
    editionLanguages: [],
    traits: [],
    notes: null,
  },
];

describe("AdminBestandView search", () => {
  it("filters the table when a scan resolves to an EAN", () => {
    render(
      <AdminBestandView
        games={games}
        showDeinventarised={false}
        canManageGames={false}
      />,
    );

    expect(screen.getByText("Catan")).toBeInTheDocument();
    expect(screen.getByText("Carcassonne")).toBeInTheDocument();

    fireEvent.click(screen.getByText("simulate-scan"));

    expect(screen.getByText("Catan")).toBeInTheDocument();
    expect(screen.queryByText("Carcassonne")).not.toBeInTheDocument();
  });
});

describe("AdminBestandView defaultQuickFilter (#224-Folge)", () => {
  it("pre-selects the quick filter from the Admin-Dashboard deep link", () => {
    render(
      <AdminBestandView
        games={[
          ...games,
          {
            ...games[0],
            id: "3",
            title: "Nicht erfasst",
            zustand: "nicht-erfasst" as const,
            isUnconfirmed: false,
          },
        ]}
        showDeinventarised={false}
        canManageGames={false}
        defaultQuickFilter="nicht-erfasst"
      />,
    );

    expect(
      screen.getByRole("cell", { name: "Nicht erfasst" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Catan")).not.toBeInTheDocument();
    expect(screen.queryByText("Carcassonne")).not.toBeInTheDocument();
  });
});

describe("AdminBestandView CSV export gating", () => {
  it("hides the export without games:manage", () => {
    render(
      <AdminBestandView
        games={games}
        showDeinventarised={false}
        canManageGames={false}
      />,
    );

    expect(screen.queryByText("csv-export-dialog")).not.toBeInTheDocument();
  });

  it("shows the export with games:manage", () => {
    render(
      <AdminBestandView
        games={games}
        showDeinventarised={false}
        canManageGames={true}
      />,
    );

    expect(screen.getByText("csv-export-dialog")).toBeInTheDocument();
  });
});

describe("AdminBestandView — unbestätigt-Kennzeichnung (#406)", () => {
  it("shows the unbestätigt pill for a game with an open, unconfirmed handover", () => {
    render(
      <AdminBestandView
        games={[{ ...games[0], isUnconfirmed: true }]}
        showDeinventarised={false}
        canManageGames={false}
      />,
    );

    expect(screen.getByText("unbestätigt")).toBeInTheDocument();
  });

  it("hides the unbestätigt pill otherwise", () => {
    render(
      <AdminBestandView
        games={games}
        showDeinventarised={false}
        canManageGames={false}
      />,
    );

    expect(screen.queryByText("unbestätigt")).not.toBeInTheDocument();
  });
});

describe("AdminBestandView — Sortierung und Treffer-Hervorhebung (#1029)", () => {
  const numbered = [
    { ...games[0], inventoryNumber: 7 },
    { ...games[1], inventoryNumber: 3 },
  ];

  function renderView() {
    return render(
      <AdminBestandView
        games={numbered}
        showDeinventarised={false}
        canManageGames={false}
      />,
    );
  }

  function rowTitles() {
    return screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => row.querySelector("a")?.textContent);
  }

  it("sorts by a column header and returns to the default order", () => {
    renderView();
    const header = screen.getByRole("button", { name: "Inv.-Nr." });

    fireEvent.click(header);
    expect(rowTitles()).toEqual(["Carcassonne", "Catan"]);

    fireEvent.click(header);
    expect(rowTitles()).toEqual(["Catan", "Carcassonne"]);
    expect(header.closest("th")).toHaveAttribute("aria-sort", "descending");

    fireEvent.click(header);
    expect(header.closest("th")).toHaveAttribute("aria-sort", "none");
  });

  it("finds an inventory number and highlights it", () => {
    const { container } = renderView();

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "3" } });

    expect(rowTitles()).toEqual(["Carcassonne"]);
    expect(container.querySelector("mark")?.textContent).toBe("3");
  });

  it("shows a highlighted BGG-ID match below the title", () => {
    const { container } = renderView();

    fireEvent.change(screen.getByRole("textbox"), { target: { value: "13" } });

    expect(screen.getByText(/BGG-ID:/)).toBeInTheDocument();
    expect(container.querySelector("mark")?.textContent).toBe("13");
  });
});

describe("AdminBestandView: deinventarisierte Exemplare (#1065)", () => {
  const archived = {
    ...games[0],
    status: "DEINVENTARISED" as const,
    archivedReason: "Wasserschaden",
  };
  const view = (canAdmin: boolean) =>
    render(
      <AdminBestandView
        games={[archived]}
        showDeinventarised
        canManageGames
        canAdmin={canAdmin}
      />,
    );
  const openMenu = () =>
    userEvent.click(screen.getByRole("button", { name: "Aktionen" }));

  it("keeps the reason and offers nothing without admin:access", () => {
    view(false);

    expect(screen.getByText("Wasserschaden")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aktionen" })).toBeNull();
  });

  it.each([
    ["Exemplar löschen", "delete-copy-1"],
    ["Titel löschen", "delete-title-bg-1"],
  ])("lets admins choose „%s“", async (item, dialog) => {
    view(true);
    expect(screen.getByText("Wasserschaden")).toBeTruthy();

    await openMenu();
    await userEvent.click(await screen.findByRole("menuitem", { name: item }));

    expect(screen.getByText(dialog)).toBeTruthy();
  });
});
