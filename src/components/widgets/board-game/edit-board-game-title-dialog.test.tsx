vi.mock("@/lib/ludothek/inventory-number-swap", () => ({
  loadSwapCopies: vi.fn().mockResolvedValue({ error: "Keine Berechtigung." }),
  swapInventoryNumbers: vi.fn(),
}));
vi.mock("@/lib/ludothek/board-game-cover-upload", () => ({
  getBoardGameCoverUploadToken: vi.fn(),
  discardBoardGameCover: vi.fn(),
}));
vi.mock("@/components/widgets/board-game/copy-title-without-bgg", () => ({
  CopyTitleWithoutBgg: () => <button>Kopie anlegen (ohne BGG)</button>,
}));
vi.mock("@/lib/ludothek/taxonomy/contributor-actions", () => ({
  listContributorNames: async () => [],
}));
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BoardGameKind } from "@prisma/client";
import { EditBoardGameTitleDialog } from "@/components/widgets/board-game/edit-board-game-title-dialog";
import { ActionDialogOpenOverride } from "@/components/ui/action-dialog";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

const previewMergeMock = vi.fn();
vi.mock("@/lib/ludothek/board-game-merge", () => ({
  previewBoardGameMerge: (...args: unknown[]) => previewMergeMock(...args),
  mergeBoardGames: vi.fn(),
  listMergeTitleOptions: vi.fn(),
}));

const updateBoardGameMock = vi.fn();
vi.mock("@/lib/ludothek/board-games", () => ({
  updateBoardGame: (...args: unknown[]) => updateBoardGameMock(...args),
}));

const previewBggImportMock = vi.fn();
const translateDescriptionMock = vi.fn();
const fetchExplainerVideoOptionsMock = vi.fn();
vi.mock("@/lib/ludothek/board-games-bgg-import", () => ({
  previewBggImport: (...args: unknown[]) => previewBggImportMock(...args),
  translateDescription: (...args: unknown[]) =>
    translateDescriptionMock(...args),
  fetchExplainerVideoOptions: (...args: unknown[]) =>
    fetchExplainerVideoOptionsMock(...args),
}));

vi.mock("@/lib/ludothek/ean-search", () => ({
  searchEanForBoardGame: vi
    .fn()
    .mockResolvedValue({ success: true, results: [] }),
}));

// Pulled in via `TitleOverviewDialog` (#203/#203-Folge) — this file only
// tests the trigger's visibility, not the nested dialog's own logic (see
// title-overview-dialog.test.tsx).
vi.mock("@/lib/ludothek/board-game-alternate-names", () => ({
  addAlternateName: vi.fn(),
  deleteAlternateName: vi.fn(),
  promoteAlternateNameToTitle: vi.fn(),
  promoteAlternateNameToSecondaryTitle: vi.fn(),
  swapTitleAndSecondaryTitle: vi.fn(),
  clearSecondaryTitle: vi.fn(),
  deleteSecondaryTitle: vi.fn(),
  listAlternateNames: vi
    .fn()
    .mockResolvedValue({ success: true, alternateNames: [] }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const GAME_WITHOUT_BGG_ID = {
  boardGameId: "title-1",
  title: "Arche Nova",
  secondaryTitle: null,
  languageDependence: null,
  publisher: [],
  author: [],
  illustrator: [],
  yearPublished: null,
  editionLanguages: [],
  eans: [],
  kind: BoardGameKind.BOARDGAME,
  bggId: null,
  minPlayers: 1,
  maxPlayers: 4,
  playTimeMinutes: 90,
  weight: 3.7,
  averageRating: 8.5,
  imageUrl: null,
  description: null,
  mechanics: [],
  categories: [],
  explainerVideoUrl: null,
  traits: [],
  notes: null,
};

const GAME_WITH_BGG_ID = { ...GAME_WITHOUT_BGG_ID, bggId: 342942 };

const BGG_DATA = {
  title: "Ark Nova",
  minPlayers: 1,
  maxPlayers: 4,
  playTimeMinutes: 150,
  weight: 3.7,
  averageRating: 8.5,
  imageUrl: "https://cf.geekdo-images.com/full.jpg",
  description: "Baue einen modernen Zoo.",
  mechanics: ["Kartenspiel"],
  categories: [],
  traits: [],
  alternateNames: [],
  explainerVideoUrl: null,
  germanExplainerVideos: [],
  englishExplainerVideos: [],
  designers: [],
  illustrators: [],
  author: [],
  yearPublished: null,
  editionLanguages: [],
  versions: [],
};

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Titel bearbeiten" }));
}

describe("EditBoardGameTitleDialog — BGG-Abgleich (#189)", () => {
  it("hides the compare button when the title has no bggId", async () => {
    const user = userEvent.setup();
    render(<EditBoardGameTitleDialog game={GAME_WITHOUT_BGG_ID} />);
    await openDialog(user);

    expect(
      screen.queryByRole("button", { name: "Daten mit BGG abgleichen" }),
    ).not.toBeInTheDocument();
  });

  it("loads and shows the BGG comparison panel", async () => {
    const user = userEvent.setup();
    previewBggImportMock.mockResolvedValue({ success: true, data: BGG_DATA });
    render(<EditBoardGameTitleDialog game={GAME_WITH_BGG_ID} />);
    await openDialog(user);

    await user.click(
      screen.getByRole("button", { name: "Daten mit BGG abgleichen" }),
    );

    expect(previewBggImportMock).toHaveBeenCalledWith(342942);
    expect(await screen.findByText("Abweichungen zu BGG")).toBeInTheDocument();
  });

  it("hides the edit form while comparing, shows it again after closing", async () => {
    const user = userEvent.setup();
    previewBggImportMock.mockResolvedValue({ success: true, data: BGG_DATA });
    render(<EditBoardGameTitleDialog game={GAME_WITH_BGG_ID} />);
    await openDialog(user);
    await user.click(
      screen.getByRole("button", { name: "Daten mit BGG abgleichen" }),
    );
    await screen.findByText("Abweichungen zu BGG");

    expect(screen.queryByLabelText("Titel")).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Abgleich schließen" }),
    );

    expect(screen.queryByText("Abweichungen zu BGG")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Daten mit BGG abgleichen" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Titel")).toBeInTheDocument();
  });

  it("applies a BGG value into the form and shows the field again once done", async () => {
    const user = userEvent.setup();
    previewBggImportMock.mockResolvedValue({ success: true, data: BGG_DATA });
    render(<EditBoardGameTitleDialog game={GAME_WITH_BGG_ID} />);
    await openDialog(user);
    await user.click(
      screen.getByRole("button", { name: "Daten mit BGG abgleichen" }),
    );
    await screen.findByText("Abweichungen zu BGG");

    await user.click(
      screen.getByRole("button", { name: "Titel: BGG-Wert übernehmen" }),
    );
    await user.click(screen.getByRole("button", { name: "Fertig" }));

    expect(screen.getByLabelText("Titel")).toHaveValue("Ark Nova");
  });

  it("shows a speaking error when the BGG fetch fails", async () => {
    const user = userEvent.setup();
    previewBggImportMock.mockResolvedValue({
      success: false,
      error: "BoardGameGeek ist aktuell nicht erreichbar.",
    });
    render(<EditBoardGameTitleDialog game={GAME_WITH_BGG_ID} />);
    await openDialog(user);

    await user.click(
      screen.getByRole("button", { name: "Daten mit BGG abgleichen" }),
    );

    expect(
      await screen.findByText("BoardGameGeek ist aktuell nicht erreichbar."),
    ).toBeInTheDocument();
  });
});

describe("EditBoardGameTitleDialog — Kollision der BGG-ID", () => {
  const party = { imageUrl: null, copyCount: 0, inventoryNumbers: [] };
  const COLLISION = {
    error: "Die BGG-ID 342942 gehört bereits zum Titel „Alt“.",
    conflicts: [
      {
        field: "bggId",
        value: "342942",
        current: { ...party, title: "Arche Nova" },
        owner: { ...party, id: "title-2", title: "Alt" },
      },
    ],
  };

  async function saveIntoCollision(user: ReturnType<typeof userEvent.setup>) {
    updateBoardGameMock
      .mockResolvedValueOnce(COLLISION)
      .mockResolvedValueOnce({ success: true });
    render(<EditBoardGameTitleDialog game={GAME_WITH_BGG_ID} />);
    await openDialog(user);
    await user.click(screen.getByRole("button", { name: "Speichern" }));
  }

  it("takes the value from the owner when the edited title wins", async () => {
    const user = userEvent.setup();
    await saveIntoCollision(user);

    expect(screen.getByRole("button", { name: "Speichern" })).toBeDisabled();
    expect(screen.getAllByText("kein Exemplar")).toHaveLength(2);
    await user.click(
      screen.getByRole("button", {
        name: "Wird gerade bearbeitet: Bekommt die BGG-ID",
      }),
    );
    await user.click(screen.getByRole("button", { name: "BGG-ID entfernen" }));
    await user.click(screen.getByRole("button", { name: "Speichern" }));

    expect(updateBoardGameMock).toHaveBeenLastCalledWith(
      "title-1",
      expect.objectContaining({ bggId: 342942 }),
      [
        {
          ownerId: "title-2",
          field: "bggId",
          value: "342942",
          replacement: null,
        },
      ],
    );
  });

  it("offers to merge both titles and previews the merge (#892)", async () => {
    previewMergeMock.mockResolvedValue({ error: "Vorschau nicht möglich." });
    const user = userEvent.setup();
    await saveIntoCollision(user);

    await user.click(
      screen.getByRole("button", {
        name: "Dasselbe Spiel? Titel zusammenführen",
      }),
    );

    expect(previewMergeMock).toHaveBeenCalledWith("title-1", "title-2");
    expect(
      await screen.findByText("Vorschau nicht möglich."),
    ).toBeInTheDocument();

    // Der zweite, nie abgerufene Speichern-Wert darf nicht in den nächsten
    // Test durchsickern.
    updateBoardGameMock.mockReset();
  });

  it("corrects the edited title's value when the owner wins", async () => {
    const user = userEvent.setup();
    await saveIntoCollision(user);

    await user.click(
      screen.getByRole("button", {
        name: "Hat sie bisher: Behält die BGG-ID",
      }),
    );
    await user.type(screen.getByLabelText("Richtige BGG-ID"), "447208");
    await user.click(
      screen.getByRole("button", { name: "Korrektur übernehmen" }),
    );
    await user.click(screen.getByRole("button", { name: "Speichern" }));

    expect(updateBoardGameMock).toHaveBeenLastCalledWith(
      "title-1",
      expect.objectContaining({ bggId: 447208 }),
      [],
    );
  });
});

describe("EditBoardGameTitleDialog — ungültige EAN beim Speichern (#322)", () => {
  it("asks for confirmation and resaves without the EAN when confirmed", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    updateBoardGameMock
      .mockResolvedValueOnce({
        error: "Diese EAN ist ungültig. Bitte die Prüfziffer kontrollieren.",
        invalidEan: true,
      })
      .mockResolvedValueOnce({ success: true });

    render(
      <EditBoardGameTitleDialog
        game={{ ...GAME_WITHOUT_BGG_ID, eans: ["x"] }}
      />,
    );
    await openDialog(user);
    await user.click(screen.getByRole("button", { name: "Speichern" }));

    expect(confirmSpy).toHaveBeenCalled();
    expect(updateBoardGameMock).toHaveBeenCalledTimes(2);
    expect(updateBoardGameMock).toHaveBeenLastCalledWith(
      "title-1",
      expect.objectContaining({ eans: [] }),
      [],
    );
    confirmSpy.mockRestore();
  });

  it("leaves the blocking error in place when the confirmation is declined", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    updateBoardGameMock.mockResolvedValue({
      error: "Diese EAN ist ungültig. Bitte die Prüfziffer kontrollieren.",
      invalidEan: true,
    });

    render(
      <EditBoardGameTitleDialog
        game={{ ...GAME_WITHOUT_BGG_ID, eans: ["x"] }}
      />,
    );
    await openDialog(user);
    await user.click(screen.getByRole("button", { name: "Speichern" }));

    expect(confirmSpy).toHaveBeenCalled();
    expect(updateBoardGameMock).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText(
        "Diese EAN ist ungültig. Bitte die Prüfziffer kontrollieren.",
      ),
    ).toBeInTheDocument();
    confirmSpy.mockRestore();
  });
});

describe("EditBoardGameTitleDialog — Öffnen aus dem „⋯“-Menü (#1103)", () => {
  it("opens when an ActionDialogOpenOverride sets it open", () => {
    const onOpenChange = vi.fn();
    render(
      <ActionDialogOpenOverride open onOpenChange={onOpenChange}>
        <EditBoardGameTitleDialog game={GAME_WITHOUT_BGG_ID} />
      </ActionDialogOpenOverride>,
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("closes through the override's onOpenChange", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(
      <ActionDialogOpenOverride open onOpenChange={onOpenChange}>
        <EditBoardGameTitleDialog game={GAME_WITHOUT_BGG_ID} />
      </ActionDialogOpenOverride>,
    );

    await user.keyboard("{Escape}");

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
