import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MergeBoardGameDialog } from "./merge-board-game-dialog";

const pushMock = vi.fn();
const refreshMock = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}));

const previewMock = vi.fn();
const mergeMock = vi.fn();
const optionsMock = vi.fn();
vi.mock("@/lib/ludothek/board-game-merge", () => ({
  previewBoardGameMerge: (...args: unknown[]) => previewMock(...args),
  mergeBoardGames: (...args: unknown[]) => mergeMock(...args),
  listMergeTitleOptions: (...args: unknown[]) => optionsMock(...args),
}));

const party = (id: string, title: string) => ({
  id,
  slug: id,
  title,
  secondaryTitle: null,
  imageUrl: null,
  copyCount: 1,
  inventoryNumbers: [],
});

const PREVIEW = {
  survivor: party("z", "Carcassonne"),
  dropped: party("q", "Carcassonne (DE)"),
  autoFilled: ["imageUrl"],
  conflicts: [{ field: "bggId", survivor: 1, dropped: 2 }],
  moves: {
    copies: 2,
    collectionEntries: 0,
    eventLoans: 0,
    explainerGames: 0,
    lfgPosts: 0,
    marketListings: 0,
    sparePartListings: 0,
  },
  droppedPrivateInventoryNumbers: [12],
  version: "v1",
};

beforeEach(() => {
  optionsMock.mockResolvedValue({
    success: true,
    options: [{ id: "q", label: "Carcassonne (DE) (q)" }],
  });
  previewMock.mockResolvedValue({ success: true, value: PREVIEW });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderDialog(otherId?: string, stayOnPage = false) {
  return render(
    <MergeBoardGameDialog
      boardGameId="z"
      boardGameTitle="Carcassonne"
      otherId={otherId}
      stayOnPage={stayOnPage}
      open
      onOpenChange={vi.fn()}
    />,
  );
}

describe("MergeBoardGameDialog (#892)", () => {
  it("lists the other titles, excluding the current one", async () => {
    renderDialog();

    await waitFor(() => expect(optionsMock).toHaveBeenCalledWith("z"));
    expect(previewMock).not.toHaveBeenCalled();
  });

  it("shows survivor, moves and dropped private numbers; submit waits for every decision", async () => {
    const user = userEvent.setup();
    mergeMock.mockResolvedValue({
      success: true,
      value: { survivorSlug: "z", droppedSlug: "q" },
    });
    renderDialog("q");

    expect(await screen.findByText("Bleibt bestehen")).toBeInTheDocument();
    expect(screen.getByText("2 Exemplare")).toBeInTheDocument();
    expect(screen.getByText(/pinv-12/)).toBeInTheDocument();
    expect(
      screen.getByText(/Automatisch übernommen.*Bild/),
    ).toBeInTheDocument();

    const submit = screen.getByRole("button", { name: "Zusammenführen" });
    expect(submit).toBeDisabled();

    await user.click(
      screen.getByRole("button", {
        name: "BGG-ID: Wert von „Carcassonne (DE)“ übernehmen",
      }),
    );
    expect(submit).toBeEnabled();
    await user.click(submit);

    expect(mergeMock).toHaveBeenCalledWith(
      "z",
      "q",
      { bggId: "dropped" },
      "v1",
    );
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith("/ludothek/z"));
  });

  it("refreshes the page it stays on (#1106)", async () => {
    const user = userEvent.setup();
    mergeMock.mockResolvedValue({
      success: true,
      value: { survivorSlug: "z", droppedSlug: "q" },
    });
    previewMock.mockResolvedValue({
      success: true,
      value: { ...PREVIEW, conflicts: [] },
    });
    renderDialog("q", true);

    await user.click(
      await screen.findByRole("button", { name: "Zusammenführen" }),
    );

    await waitFor(() => expect(refreshMock).toHaveBeenCalled());
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("shows a merge error inside the dialog", async () => {
    const user = userEvent.setup();
    mergeMock.mockResolvedValue({
      error: "Der Eintrag wurde inzwischen geändert.",
    });
    previewMock.mockResolvedValue({
      success: true,
      value: { ...PREVIEW, conflicts: [] },
    });
    renderDialog("q");

    await user.click(
      await screen.findByRole("button", { name: "Zusammenführen" }),
    );

    expect(
      await screen.findByText("Der Eintrag wurde inzwischen geändert."),
    ).toBeInTheDocument();
    expect(pushMock).not.toHaveBeenCalled();
  });

  it("changes nothing without confirmation", async () => {
    renderDialog("q");

    await screen.findByText("Bleibt bestehen");
    expect(mergeMock).not.toHaveBeenCalled();
  });
});
