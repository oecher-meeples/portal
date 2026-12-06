import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { GameActionsCopy } from "@/lib/ludothek/copy-actions";

vi.mock("@/lib/ludothek/inventory-number-swap", () => ({
  loadSwapCopies: vi.fn().mockResolvedValue({ error: "Keine Berechtigung." }),
  swapInventoryNumbers: vi.fn(),
}));
vi.mock("@/components/widgets/board-game/hard-delete-dialog", () => ({
  HardDeleteDialog: ({
    kind,
    id,
    open,
  }: {
    kind: string;
    id: string;
    open?: boolean;
  }) =>
    open ? (
      <p>
        Löschen-Dialog ({kind}) für {id}
      </p>
    ) : null,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock(
  "@/components/widgets/board-game/deinventorise-board-game-dialog",
  () => ({
    DeinventoriseBoardGameDialog: ({
      gameId,
      open,
    }: {
      gameId: string;
      open?: boolean;
    }) =>
      open === undefined ? (
        <button type="button">Deinventarisieren</button>
      ) : open ? (
        <p>Deinventarisieren-Dialog offen für {gameId}</p>
      ) : null,
  }),
);
vi.mock("@/components/widgets/board-game/add-game-copy-dialog", () => ({
  AddGameCopyDialog: ({ open }: { open?: boolean }) =>
    open === undefined ? (
      <button type="button">Weiteres Exemplar</button>
    ) : open ? (
      <p>Weiteres-Exemplar-Dialog offen</p>
    ) : null,
}));
vi.mock(
  "@/components/widgets/board-game/edit-board-game-exemplar-dialog",
  () => ({
    EditBoardGameExemplarDialog: ({
      copyId,
      triggerLabel,
      open,
    }: {
      copyId: string;
      triggerLabel?: string;
      open?: boolean;
    }) =>
      open === undefined ? (
        <button type="button">{triggerLabel ?? "Bearbeiten"}</button>
      ) : open ? (
        <p>Mängelvermerk-Dialog offen für {copyId}</p>
      ) : null,
  }),
);
vi.mock("@/components/widgets/game-holding/holding-mini-dialogs", () => ({
  BorrowGameDialog: ({
    gameCopyId,
    open,
  }: {
    gameCopyId: string;
    open?: boolean;
  }) => (open ? <p>Ausleihen-Dialog offen für {gameCopyId}</p> : null),
  ReceiveGameDialog: ({
    gameCopyId,
    open,
  }: {
    gameCopyId: string;
    open?: boolean;
  }) => (open ? <p>Erhalten-Dialog offen für {gameCopyId}</p> : null),
  GiveToMeepleDialog: ({
    gameCopyId,
    open,
  }: {
    gameCopyId: string;
    open?: boolean;
  }) => (open ? <p>Weitergeben-Dialog offen für {gameCopyId}</p> : null),
  UnitTargetDialog: ({
    gameCopyId,
    open,
  }: {
    gameCopyId: string;
    open?: boolean;
  }) => (open ? <p>Einheit-Dialog offen für {gameCopyId}</p> : null),
}));
vi.mock("@/components/widgets/game-holding/copy-extra-dialogs", () => ({
  ExternalGiveDialog: ({
    gameCopyId,
    open,
  }: {
    gameCopyId: string;
    open?: boolean;
  }) => (open ? <p>Extern-Dialog offen für {gameCopyId}</p> : null),
  LendToMemberDialog: ({
    gameCopyId,
    open,
  }: {
    gameCopyId: string;
    open?: boolean;
  }) => (open ? <p>Ausgeben-Dialog offen für {gameCopyId}</p> : null),
  RecordCheckDialog: ({
    gameCopyId,
    open,
  }: {
    gameCopyId: string;
    open?: boolean;
  }) => (open ? <p>Kontrolle-Dialog offen für {gameCopyId}</p> : null),
  RequestCheckDialog: ({
    gameCopyId,
    open,
  }: {
    gameCopyId: string;
    open?: boolean;
  }) => (open ? <p>Prüfung-Dialog offen für {gameCopyId}</p> : null),
}));

// Event-Dialoge ziehen Server Actions nach — getestet in game-copy-quick-actions.
vi.mock("@/components/widgets/game-holding/event-transfer-dialog", () => ({
  EventTransferDialog: () => null,
}));
vi.mock("@/components/widgets/event-loan/event-loan-dialogs", () => ({
  ControlledEventLoanDialog: () => null,
}));

const isMobileMock = vi.fn(() => false);
vi.mock("@/components/ui/use-media-query", () => ({
  useIsMobile: () => isMobileMock(),
}));

/** Was der Server-Datenaufbau für diese Session liefern würde. */
let loaded: {
  copies: GameActionsCopy[];
  canManageGames: boolean;
  canAdmin?: boolean;
};
const loadMock = vi.fn(async () => ({
  context: {
    canBorrow: true,
    canManageGames: loaded.canManageGames,
    canAdmin: loaded.canAdmin,
  },
  copies: loaded.copies,
}));
vi.mock("@/lib/ludothek/copy-action-data", () => ({
  loadCopyActionData: () => loadMock(),
}));

const { GameActionsMenu } = await import("./game-actions-menu");

afterEach(() => {
  cleanup();
});

function copy(overrides: Partial<GameActionsCopy> = {}): GameActionsCopy {
  return {
    id: "copy-1",
    zustand: "frei",
    locationChain: "Regal A",
    condition: null,
    inventoryNumber: null,
    ruleBookLanguages: [],
    versionId: null,
    displayLanguage: null,
    valueCents: null,
    acquiredOn: null,
    isMine: false,
    isUnconfirmed: false,
    isPassOnly: false,
    needsCheck: false,
    ...overrides,
  };
}

function renderMenu(
  copies: GameActionsCopy[],
  canManageGames: boolean,
  titleActions?: { label: string; onSelect: () => void }[],
  canAdmin = false,
) {
  loaded = { copies, canManageGames, canAdmin };
  render(
    <GameActionsMenu
      copyIds={copies.map((c) => c.id)}
      boardGameId="game-1"
      boardGameTitle="Arche Nova"
      titleActions={titleActions}
    />,
  );
}

describe("GameActionsMenu — single copy", () => {
  it("offers Ausleihen/Umlagern on a free copy, not Erhalten/Weitergeben (#548)", async () => {
    renderMenu([copy()], false);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));

    for (const label of ["Ausleihen", "Umlagern", "Prüfung anfordern"]) {
      expect(await screen.findByText(label)).toBeInTheDocument();
    }
    // "frei" (in einer Einheit) heißt: niemand hält das Exemplar gerade, also
    // gibt es niemanden, der es weitergeben (#405) oder zurückgeben könnte.
    expect(screen.queryByText("Weitergeben")).not.toBeInTheDocument();
    expect(screen.queryByText("Erhalten")).not.toBeInTheDocument();
  });

  it("shows Weitergeben when the copy is currently with the acting session (#128)", async () => {
    renderMenu(
      [copy({ zustand: "ausgeliehen-verfuegbar", isMine: true })],
      false,
    );

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));

    expect(await screen.findByText("Weitergeben")).toBeInTheDocument();
  });

  it("hides the games:manage entries without permission", async () => {
    renderMenu([copy()], false);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));

    expect(await screen.findByText("Ausleihen")).toBeInTheDocument();
    expect(
      screen.queryByText("An Vereinsmitglied ausgeben"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Weiteres Exemplar")).not.toBeInTheDocument();
    expect(screen.queryByText("Deinventarisieren")).not.toBeInTheDocument();
    expect(screen.queryByText("Exemplar bearbeiten")).not.toBeInTheDocument();
  });

  it("shows the games:manage entries for games:manage holders", async () => {
    renderMenu([copy()], true);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));

    expect(await screen.findByText("Prüfung anfordern")).toBeInTheDocument();
    expect(screen.getByText("Weiteres Exemplar")).toBeInTheDocument();
    expect(screen.getByText("Deinventarisieren")).toBeInTheDocument();
  });

  it("offers „Exemplar löschen“ only with admin:access and opens the delete dialog (#796)", async () => {
    renderMenu([copy()], true, undefined, true);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));
    fireEvent.click(await screen.findByText("Exemplar löschen"));

    expect(
      await screen.findByText("Löschen-Dialog (copy) für copy-1"),
    ).toBeInTheDocument();
  });

  it("hides „Exemplar löschen“ without admin:access even for games:manage (#796)", async () => {
    renderMenu([copy()], true);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));

    expect(await screen.findByText("Deinventarisieren")).toBeInTheDocument();
    expect(screen.queryByText("Exemplar löschen")).not.toBeInTheDocument();
  });

  it("offers title actions to games:manage holders only (#892)", async () => {
    const onSelect = vi.fn();
    renderMenu([copy()], true, [{ label: "Zusammenführen mit …", onSelect }]);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));
    fireEvent.click(await screen.findByText("Zusammenführen mit …"));

    expect(onSelect).toHaveBeenCalled();
  });

  it("hides title actions without games:manage (#892)", async () => {
    renderMenu([copy()], false, [
      { label: "Zusammenführen mit …", onSelect: vi.fn() },
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));

    expect(await screen.findByText("Ausleihen")).toBeInTheDocument();
    expect(screen.queryByText("Zusammenführen mit …")).not.toBeInTheDocument();
  });

  it("hides Weitergeben when the copy is with someone other than the current session (#128)", async () => {
    renderMenu(
      [copy({ zustand: "ausgeliehen-verfuegbar", isMine: false })],
      false,
    );

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));

    expect(await screen.findByText("Erhalten")).toBeInTheDocument();
    expect(screen.queryByText("Weitergeben")).not.toBeInTheDocument();
    // Verliehen — nicht aus einer Einheit ausleihbar oder umlagerbar (#548).
    expect(screen.queryByText("Ausleihen")).not.toBeInTheDocument();
    expect(screen.queryByText("Umlagern")).not.toBeInTheDocument();
  });

  it("shows Weitergeben for games:manage on any exemplar currently with a person, regardless of isMine (#405)", async () => {
    renderMenu(
      [copy({ zustand: "ausgeliehen-verfuegbar", isMine: false })],
      true,
    );

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));

    expect(await screen.findByText("Weitergeben")).toBeInTheDocument();
  });

  it("offers Exemplar bearbeiten for games:manage holders (Plan-Schritt 10)", async () => {
    renderMenu([copy({ condition: "Ecke eingedrückt" })], true);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));

    expect(await screen.findByText("Exemplar bearbeiten")).toBeInTheDocument();
  });

  it("opens Exemplar bearbeiten outside the menu, so its text fields accept typing", async () => {
    renderMenu([copy()], true);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Exemplar bearbeiten" }),
    );

    expect(
      await screen.findByText("Mängelvermerk-Dialog offen für copy-1"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Exemplar wählen")).not.toBeInTheDocument();
  });

  it("opens Weiteres Exemplar outside the menu", async () => {
    renderMenu([copy()], true);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));
    fireEvent.click(
      await screen.findByRole("menuitem", { name: "Weiteres Exemplar" }),
    );

    expect(
      await screen.findByText("Weiteres-Exemplar-Dialog offen"),
    ).toBeInTheDocument();
  });
});

describe("GameActionsMenu — several copies open the Exemplar-Auswahl-Popup first (Plan-Schritt 12)", () => {
  const TWO_COPIES = [
    copy({ id: "copy-1", zustand: "frei", locationChain: "Regal A" }),
    copy({
      id: "copy-2",
      zustand: "ausgeliehen-verfuegbar",
      locationChain: "bei Alex",
      isMine: true,
    }),
  ];

  const TWO_FREE_COPIES = [
    copy({ id: "copy-1", zustand: "frei", locationChain: "Regal A" }),
    copy({ id: "copy-2", zustand: "frei", locationChain: "Regal B" }),
  ];

  it("opens the picker instead of the mini-dialog directly for an exemplar-bound action", async () => {
    renderMenu(TWO_FREE_COPIES, false);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));
    fireEvent.click(await screen.findByText("Ausleihen"));

    expect(await screen.findByText("Exemplar wählen")).toBeInTheDocument();
    expect(screen.getByText("Regal A")).toBeInTheDocument();
    expect(screen.getByText("Regal B")).toBeInTheDocument();
    expect(
      screen.queryByText(/Ausleihen-Dialog offen/),
    ).not.toBeInTheDocument();
  });

  it("opens the correct mini-dialog with the chosen gameCopyId after picking", async () => {
    renderMenu(TWO_FREE_COPIES, false);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));
    fireEvent.click(await screen.findByText("Ausleihen"));
    fireEvent.click(await screen.findByText("Regal B"));

    expect(
      await screen.findByText("Ausleihen-Dialog offen für copy-2"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Exemplar wählen")).not.toBeInTheDocument();
  });

  it("routes Exemplar bearbeiten through the picker too", async () => {
    renderMenu(TWO_COPIES, true);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));
    fireEvent.click(await screen.findByText("Exemplar bearbeiten"));
    fireEvent.click(await screen.findByText("Regal A"));

    expect(
      await screen.findByText("Mängelvermerk-Dialog offen für copy-1"),
    ).toBeInTheDocument();
  });

  it("hides Weitergeben in the menu when no copy is currently with a person (#405)", async () => {
    renderMenu(
      [
        copy({ id: "copy-1", zustand: "frei" }),
        copy({ id: "copy-2", zustand: "wartung" }),
      ],
      false,
    );

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));

    expect(await screen.findByText("Ausleihen")).toBeInTheDocument();
    expect(screen.queryByText("Weitergeben")).not.toBeInTheDocument();
  });

  it("skips the picker when only one copy is eligible for the action (#405, #548)", async () => {
    renderMenu(TWO_COPIES, false);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));
    fireEvent.click(await screen.findByText("Weitergeben"));

    // copy-1 is "frei" (in a unit, not with a person) — excluded, so the
    // only eligible copy-2 opens directly.
    expect(
      await screen.findByText("Weitergeben-Dialog offen für copy-2"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Exemplar wählen")).not.toBeInTheDocument();
  });

  it("skips the picker for 'Weiteres Exemplar hinzufügen'", async () => {
    renderMenu(TWO_COPIES, true);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));

    expect(await screen.findByText("Weiteres Exemplar")).toBeInTheDocument();
    expect(screen.queryByText("Exemplar wählen")).not.toBeInTheDocument();
  });
});

describe("GameActionsMenu — Beschreibungen und Datenaufbau (#849)", () => {
  it("shows each description under its entry on a phone", async () => {
    isMobileMock.mockReturnValue(true);
    renderMenu([copy()], false);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));

    expect(
      await screen.findByText(/Das Spiel wechselt die Einheit/),
    ).toBeInTheDocument();
    isMobileMock.mockReturnValue(false);
  });

  it("loads rights and copy data only when opened", async () => {
    loadMock.mockClear();
    renderMenu([copy()], false);
    expect(loadMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));

    expect(await screen.findByText("Ausleihen")).toBeInTheDocument();
    expect(screen.queryByText("Geprüft")).not.toBeInTheDocument();
    expect(screen.queryByText("Verwaltung")).not.toBeInTheDocument();
  });
});
