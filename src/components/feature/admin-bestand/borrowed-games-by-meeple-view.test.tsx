import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BorrowedGamesByMeepleView } from "./borrowed-games-by-meeple-view";
import type { MeepleWithActiveHoldings } from "@/lib/ludothek/holdings-by-meeple";

vi.mock("@/components/widgets/game-holding/game-actions-menu", () => ({
  GameActionsMenu: () => null,
}));
vi.mock("@/components/feature/admin-bestand/anonymous-loan-group", () => ({
  AnonymousLoanGroup: () => null,
}));

vi.mock("@/components/widgets/contact/meeple-contact-dialog", () => ({
  MeepleContactDialog: () => null,
}));

afterEach(cleanup);

function meeple(imageUrl: string | null): MeepleWithActiveHoldings {
  return {
    anonymous: null,
    entryKey: "member-1",
    vereinsmitgliedId: "member-1",
    memberName: "Anna",
    meepleId: null,
    profilePictureUrl: null,
    profilePictureVisibility: "INTERN",
    verfuegbar: true,
    street: null,
    postalCode: null,
    city: null,
    phone: null,
    holdings: [
      {
        holdingId: "holding-1",
        note: null,
        recordedBy: null,
        gameCopyId: "copy-1",
        boardGameId: "bg-1",
        boardGameTitle: "Ark Nova",
        boardGameSlug: "ark-nova",
        boardGameImageUrl: imageUrl,
        startedAt: new Date("2026-08-01"),
        locationChain: "",
        condition: null,
        ruleBookLanguages: [],
        inventoryNumber: null,
        isUnconfirmed: false,
      },
    ],
  };
}

function renderExpanded(imageUrl: string | null) {
  render(
    <BorrowedGamesByMeepleView
      meeples={[meeple(imageUrl)]}
      canManageGames
      assignableMembers={[]}
    />,
  );
  fireEvent.change(screen.getByPlaceholderText("Spiel suchen …"), {
    target: { value: "ark" },
  });
}

describe("BorrowedGamesByMeepleView — Cover (#875)", () => {
  it("vergrößert das Cover per Klick im Dialog", () => {
    renderExpanded("https://example.com/ark.jpg");

    fireEvent.click(
      screen.getByRole("button", { name: "Bild von Ark Nova vergrößern" }),
    );

    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("bietet ohne Cover keinen Vergrößern-Button", () => {
    renderExpanded(null);

    expect(
      screen.queryByRole("button", { name: "Bild von Ark Nova vergrößern" }),
    ).toBeNull();
  });
});
