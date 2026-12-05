import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CopyTitleWithoutBgg } from "./copy-title-without-bgg";

const copyAction = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/lib/ludothek/board-game-title-copy", () => ({
  copyBoardGameTitleWithoutBgg: (...a: unknown[]) => copyAction(...a),
}));
vi.mock("@/components/widgets/board-game/edit-board-game-title-dialog", () => ({
  EditBoardGameTitleDialog: ({
    game,
    onOpenChange,
  }: {
    game: { title: string };
    onOpenChange: (open: boolean) => void;
  }) => (
    <button onClick={() => onOpenChange(false)}>
      Bearbeiten: {game.title}
    </button>
  ),
}));
vi.mock("@/components/widgets/board-game/add-game-copy-dialog", () => ({
  AddGameCopyDialog: ({ boardGameId }: { boardGameId: string }) => (
    <p>Exemplar für {boardGameId}</p>
  ),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const COPY = { boardGameId: "game-2", title: "Loot Letter (Kopie)" };

async function createCopy(props: { onEdited?: (copy: unknown) => void } = {}) {
  const user = userEvent.setup();
  copyAction.mockResolvedValue({ success: true, game: COPY });
  render(<CopyTitleWithoutBgg sourceId="game-1" {...props} />);
  await user.click(
    screen.getByRole("button", { name: "Kopie anlegen (ohne BGG)" }),
  );
  await user.click(
    await screen.findByRole("button", {
      name: "Bearbeiten: Loot Letter (Kopie)",
    }),
  );
}

describe("CopyTitleWithoutBgg (#1069)", () => {
  it("copies the title, opens it for editing, then offers its first copy", async () => {
    await createCopy();

    expect(copyAction).toHaveBeenCalledWith("game-1");
    expect(screen.getByText("Exemplar für game-2")).toBeInTheDocument();
  });

  it("hands the edited copy to the caller instead", async () => {
    const onEdited = vi.fn();
    await createCopy({ onEdited });

    expect(onEdited).toHaveBeenCalledWith({
      id: "game-2",
      title: "Loot Letter (Kopie)",
    });
    expect(screen.queryByText(/Exemplar für/)).not.toBeInTheDocument();
  });
});
