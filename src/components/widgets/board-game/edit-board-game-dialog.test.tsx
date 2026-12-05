import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BoardGameKind } from "@prisma/client";
import {
  EditBoardGameDialog,
  type EditableBoardGame,
} from "./edit-board-game-dialog";

const updateBoardGame = vi.fn().mockResolvedValue({ success: true });
const updateGameCopy = vi.fn().mockResolvedValue({ success: true });
vi.mock("@/lib/ludothek/inventory-number-swap", () => ({
  loadSwapCopies: vi.fn().mockResolvedValue({ error: "Keine Berechtigung." }),
  swapInventoryNumbers: vi.fn(),
}));
vi.mock("@/components/widgets/board-game/copy-title-without-bgg", () => ({
  CopyTitleWithoutBgg: () => <button>Kopie anlegen (ohne BGG)</button>,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/lib/ludothek/board-games", () => ({
  updateBoardGame: (...a: unknown[]) => updateBoardGame(...a),
}));
vi.mock("@/lib/ludothek/game-copies", () => ({
  updateGameCopy: (...a: unknown[]) => updateGameCopy(...a),
}));
vi.mock("@/lib/ludothek/board-games-bgg-import", () => ({
  previewBggImport: vi.fn(),
  searchBggGamesAction: vi.fn(),
  loadBggImagesAction: vi.fn(),
  translateDescription: vi.fn(),
  fetchExplainerVideoOptions: vi.fn(),
}));
vi.mock("@/components/widgets/board-game/edit-board-game-title", () => ({
  EditBoardGameTitle: () => <p>Titelfelder</p>,
}));
vi.mock("@/components/widgets/board-game/edit-board-game-exemplar", () => ({
  EditBoardGameExemplar: () => <p>Exemplarfelder</p>,
}));
vi.mock("@/components/widgets/board-game/merge-board-game-dialog", () => ({
  MergeBoardGameDialog: () => null,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const GAME: EditableBoardGame = {
  id: "copy-1",
  boardGameId: "game-1",
  inventoryNumber: 7,
  valueCents: 2499,
  acquiredOn: "2026-01-02",
  versionId: "version-1",
  displayLanguage: null,
  title: "Odd Ville",
  secondaryTitle: null,
  eans: [],
  condition: null,
  kind: BoardGameKind.BOARDGAME,
  bggId: 123,
  minPlayers: null,
  maxPlayers: null,
  playTimeMinutes: null,
  weight: null,
  averageRating: null,
  imageUrl: null,
  description: null,
  mechanics: [],
  categories: [],
  explainerVideoUrl: null,
  languageDependence: null,
  ruleBookLanguages: [],
  author: [],
  illustrator: [],
  yearPublished: null,
  traits: [],
  notes: null,
};

async function open() {
  const user = userEvent.setup();
  render(<EditBoardGameDialog game={GAME} />);
  await user.click(screen.getByRole("button", { name: "Bearbeiten" }));
  return user;
}

describe("EditBoardGameDialog (#1058)", () => {
  it("offers the BGG comparison next to title and copy fields", async () => {
    await open();

    expect(
      screen.getByRole("button", { name: "Daten mit BGG abgleichen" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Titelfelder")).toBeInTheDocument();
    expect(screen.getByText("Exemplarfelder")).toBeInTheDocument();
  });

  it("saves title and copy, keeping the copy's number, value and edition", async () => {
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Speichern" }));

    await waitFor(() => expect(updateGameCopy).toHaveBeenCalled());
    expect(updateBoardGame).toHaveBeenCalled();
    expect(updateGameCopy.mock.calls[0]).toMatchObject([
      "copy-1",
      {
        inventoryNumber: 7,
        valueCents: 2499,
        edition: { versionId: "version-1" },
      },
    ]);
  });
});
