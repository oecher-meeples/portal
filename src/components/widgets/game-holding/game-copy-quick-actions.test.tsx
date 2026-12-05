import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { GameActionsCopy } from "@/lib/ludothek/copy-actions";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/components/widgets/game-holding/copy-action-dialog", () => ({
  CopyActionDialog: ({
    action,
    copy,
  }: {
    action: string;
    copy: { id: string };
  }) => (
    <p>
      Dialog {action} für {copy.id}
    </p>
  ),
}));

let loaded: { copy: Partial<GameActionsCopy>; canManageGames: boolean };
const loadMock = vi.fn(async () => ({
  context: { canBorrow: true, canManageGames: loaded.canManageGames },
  copies: [
    {
      id: "copy-1",
      zustand: "frei",
      locationChain: "Regal A",
      isMine: false,
      isUnconfirmed: false,
      isPassOnly: false,
      needsCheck: false,
      ...loaded.copy,
    },
  ],
}));
vi.mock("@/lib/ludothek/copy-action-data", () => ({
  loadCopyActionData: () => loadMock(),
}));

const { GameCopyQuickActions } = await import("./game-copy-quick-actions");

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderBar(
  copy: Partial<GameActionsCopy> = {},
  canManageGames = false,
  copyId: string | undefined = "copy-1",
) {
  loaded = { copy, canManageGames };
  render(
    <GameCopyQuickActions
      inventoryNumber={200}
      copyId={copyId}
      boardGameId="game-1"
      boardGameTitle="Azul"
    />,
  );
}

const button = (name: string) => screen.queryByRole("button", { name });
const loadedBar = () => screen.findByText("Regal A");

describe("GameCopyQuickActions (#548)", () => {
  it("names the selected copy for guests, without loading anything", () => {
    render(
      <GameCopyQuickActions
        inventoryNumber={200}
        boardGameId="game-1"
        boardGameTitle="Azul"
      />,
    );

    expect(screen.getByText("Exemplar inv-200")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(loadMock).not.toHaveBeenCalled();
  });

  it("offers only the sensible actions for a free copy", async () => {
    renderBar();
    await loadedBar();

    expect(button("Ausleihen")).toBeInTheDocument();
    expect(button("Umlagern")).toBeInTheDocument();
    expect(button("Erhalten")).not.toBeInTheDocument();
  });

  it("switches the check button with the flag (#850)", async () => {
    renderBar({ needsCheck: true });
    await loadedBar();

    expect(button("Kontrolle eintragen")).toBeInTheDocument();
    expect(button("Prüfung anfordern")).not.toBeInTheDocument();
  });

  it("adds admin actions for games:manage but never Deinventarisieren", async () => {
    renderBar({}, true);
    await loadedBar();

    expect(button("An Vereinsmitglied ausgeben")).toBeInTheDocument();
    expect(button("Exemplar bearbeiten")).toBeInTheDocument();
    expect(button("Deinventarisieren")).not.toBeInTheDocument();
  });

  it("opens the action's dialog for this exact copy", async () => {
    renderBar();
    await loadedBar();

    fireEvent.click(screen.getByRole("button", { name: "Prüfung anfordern" }));

    expect(
      screen.getByText("Dialog check-request für copy-1"),
    ).toBeInTheDocument();
  });
});

describe("GameCopyQuickActions — Event (#1045)", () => {
  const event = {
    eventId: "event-1",
    title: "Spieletag",
    inEvent: false,
    onLoan: false,
    canLoan: true,
    canMove: true,
  };

  it.each([
    ["Zum Event „Spieletag“ hinzufügen", {}, "event-add"],
    ["Herausgeben", { inEvent: true }, "event-issue"],
    ["Zurücknehmen", { inEvent: true, onLoan: true }, "event-return"],
    ["Vom Event entfernen", { inEvent: true }, "event-remove"],
  ])("offers „%s“ and opens its dialog", async (label, state, action) => {
    renderBar({ event: { ...event, ...state } });
    await loadedBar();

    fireEvent.click(screen.getByRole("button", { name: label }));

    expect(screen.getByText(`Dialog ${action} für copy-1`)).toBeInTheDocument();
  });
});
