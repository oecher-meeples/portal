import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

vi.mock("@/lib/ludothek/inventory-number-swap", () => ({
  loadSwapCopies: vi.fn().mockResolvedValue({ error: "Keine Berechtigung." }),
  swapInventoryNumbers: vi.fn(),
}));
vi.mock(
  "@/lib/events/event-return-actions",
  () => import("@/lib/__mocks__/event-return-actions"),
);
vi.mock("@/lib/ludothek/game-copy-check-actions", () => ({}));
vi.mock(
  "@/lib/ludothek/loan-hint-actions",
  () => import("@/lib/__mocks__/loan-hint-actions"),
);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
// Die übrigen Aktions-Dialoge ziehen Server-Module nach und sind hier unbeteiligt.
vi.mock("@/components/widgets/board-game/add-game-copy-dialog", () => ({
  AddGameCopyDialog: () => null,
}));
vi.mock(
  "@/components/widgets/board-game/deinventorise-board-game-dialog",
  () => ({ DeinventoriseBoardGameDialog: () => null }),
);
vi.mock("@/components/widgets/board-game/hard-delete-dialog", () => ({
  HardDeleteDialog: () => null,
}));
vi.mock(
  "@/components/widgets/board-game/edit-board-game-exemplar-dialog",
  () => ({ EditBoardGameExemplarDialog: () => null }),
);
vi.mock("@/components/widgets/game-holding/holding-mini-dialogs", () => ({
  BorrowGameDialog: () => null,
  GiveToMeepleDialog: () => null,
  ReceiveGameDialog: () => null,
  UnitTargetDialog: () => null,
}));
vi.mock("@/components/widgets/game-holding/copy-extra-dialogs", () => ({
  ExternalGiveDialog: () => null,
  LendToMemberDialog: () => null,
  RecordCheckDialog: () => null,
  RequestCheckDialog: () => null,
}));
vi.mock("@/components/widgets/game-holding/event-transfer-dialog", () => ({
  EventTransferDialog: () => null,
}));
const issueMock = vi.fn();
vi.mock("@/lib/events/event-loan-actions", () => ({
  issueEventLoanAction: (...a: unknown[]) => issueMock(...a),
  returnEventLoanAction: vi.fn(),
  findIssueCandidatesAction: vi.fn(),
  findOpenLoansForTitleAction: vi.fn(),
  eventLoanNoticeAction: async () => ({
    success: true,
    value: {
      title: "Azul",
      appRequired: null,
      reports: [
        {
          checkedAt: new Date("2026-11-01T10:00:00Z"),
          result: "INCOMPLETE",
          note: "1 Stein fehlt",
          fullyChecked: false,
        },
      ],
    },
  }),
}));
vi.mock("@/lib/ludothek/copy-action-data", () => ({
  loadCopyActionData: async () => ({
    context: { canBorrow: true, canManageGames: false },
    copies: [
      {
        id: "copy-1",
        zustand: "frei",
        locationChain: "Regal A",
        isMine: false,
        isUnconfirmed: false,
        isPassOnly: false,
        needsCheck: false,
        inventoryNumber: 200,
        event: {
          eventId: "event-1",
          title: "Spieletag",
          inEvent: true,
          onLoan: false,
          canLoan: true,
          canMove: false,
        },
      },
    ],
  }),
}));

const { GameCopyQuickActions } = await import("./game-copy-quick-actions");
const { GameActionsMenu } = await import("./game-actions-menu");

const TITLE = { id: "bg-1", title: "Azul", imageUrl: null };

beforeEach(() => {
  vi.clearAllMocks();
  issueMock.mockResolvedValue({ success: true, title: TITLE });
});
afterEach(cleanup);

/** Bestätigt den Herausgeben-Dialog und erwartet die Meldung vor der Buchung. */
async function expectNoticeBeforeBooking() {
  await screen.findByText("Das Exemplar wird an einen Gast herausgegeben.");
  const submit = (
    await screen.findAllByRole("button", { name: "Herausgeben" })
  ).at(-1)!;
  await act(async () => submit.click());

  expect(await screen.findByText("1 Stein fehlt")).toBeTruthy();
  expect(issueMock).not.toHaveBeenCalled();

  await act(async () => screen.getByRole("button", { name: "OK" }).click());

  expect(issueMock).toHaveBeenCalledWith(
    "event-1",
    { gameCopyId: "copy-1" },
    undefined,
  );
}

describe("Herausgeben auf der Spieledetailseite zeigt den Hinweis (#1052)", () => {
  it("über die Quick-Actions", async () => {
    render(
      <GameCopyQuickActions
        inventoryNumber={200}
        copyId="copy-1"
        boardGameId="bg-1"
        boardGameTitle="Azul"
      />,
    );
    const quick = await screen.findByRole("button", { name: "Herausgeben" });
    await act(async () => quick.click());

    await expectNoticeBeforeBooking();
  });

  it("über das Exemplar-Menü", async () => {
    render(
      <GameActionsMenu
        copyIds={["copy-1"]}
        boardGameId="bg-1"
        boardGameTitle="Azul"
      />,
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Aktionen" }));
    });
    const item = await screen.findByRole("menuitem", { name: /Herausgeben/ });
    await act(async () => {
      fireEvent.click(item);
    });

    await expectNoticeBeforeBooking();
  });
});
