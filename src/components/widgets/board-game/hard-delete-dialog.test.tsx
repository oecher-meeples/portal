import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
const previewCopy = vi.fn();
const previewTitle = vi.fn();
const deleteCopy = vi.fn();
const deleteTitle = vi.fn();
vi.mock("@/lib/ludothek/game-deletion", () => ({
  previewGameCopyDeletion: (...args: unknown[]) => previewCopy(...args),
  previewBoardGameDeletion: (...args: unknown[]) => previewTitle(...args),
  deleteGameCopy: (...args: unknown[]) => deleteCopy(...args),
  deleteBoardGame: (...args: unknown[]) => deleteTitle(...args),
}));

const { HardDeleteDialog } =
  await import("@/components/widgets/board-game/hard-delete-dialog");

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(cleanup);

const IMPACT = {
  title: "Arche Nova",
  copies: 3,
  holdings: 12,
  checks: 2,
  eventLoans: 1,
  privateEntries: 0,
};

describe("HardDeleteDialog (#796)", () => {
  it("names what a copy deletion takes along and deletes after confirming", async () => {
    previewCopy.mockResolvedValue({ ...IMPACT, copies: 1 });
    deleteCopy.mockResolvedValue({ success: true });
    const user = userEvent.setup();
    render(
      <HardDeleteDialog
        kind="copy"
        id="copy-1"
        title="Arche Nova"
        copyLabel="Inv.-Nr. 42"
        open
        onOpenChange={vi.fn()}
      />,
    );

    expect(
      await screen.findByText(/12 Aufenthalte, 2 Prüfungen, 1 Event-Ausleihe/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Exemplar Inv\.-Nr\. 42 von „Arche Nova“ löschen/),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/unwiderruflich/).length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: "Endgültig löschen" }));

    await waitFor(() => expect(deleteCopy).toHaveBeenCalledWith("copy-1"));
  });

  it("mentions the number of copies for a title", async () => {
    previewTitle.mockResolvedValue(IMPACT);
    render(
      <HardDeleteDialog
        kind="title"
        id="game-1"
        title="Arche Nova"
        open
        onOpenChange={vi.fn()}
      />,
    );

    expect(
      await screen.findByText(
        /3 Exemplare, 12 Aufenthalte, 2 Prüfungen, 1 Event-Ausleihe/,
      ),
    ).toBeInTheDocument();
  });

  it("blocks a title that is in private collections", async () => {
    previewTitle.mockResolvedValue({ ...IMPACT, privateEntries: 2 });
    render(
      <HardDeleteDialog
        kind="title"
        id="game-1"
        title="Arche Nova"
        open
        onOpenChange={vi.fn()}
      />,
    );

    expect(
      await screen.findByText(/2 privaten Sammlungen/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Endgültig löschen" }),
    ).toBeDisabled();
  });

  it("shows the preview error and does not allow deleting", async () => {
    previewCopy.mockResolvedValue({ error: "Keine Berechtigung." });
    render(
      <HardDeleteDialog
        kind="copy"
        id="copy-1"
        title="Arche Nova"
        open
        onOpenChange={vi.fn()}
      />,
    );

    expect(await screen.findByText("Keine Berechtigung.")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Endgültig löschen" }),
    ).toBeDisabled();
  });
});
