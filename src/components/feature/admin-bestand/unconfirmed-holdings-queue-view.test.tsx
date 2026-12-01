import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { UnconfirmedHoldingRow } from "@/lib/ludothek/unconfirmed-holdings-queue";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/lib/ludothek/holding-actions", () => ({
  confirmHoldingForGamesManager: vi.fn(),
}));

const { UnconfirmedHoldingsQueueView } =
  await import("./unconfirmed-holdings-queue-view");

afterEach(cleanup);

const row = (
  overrides: Partial<UnconfirmedHoldingRow>,
): UnconfirmedHoldingRow => ({
  id: "h-1",
  boardGameSlug: "azul",
  gameTitle: "Azul",
  imageUrl: null,
  isLoan: true,
  recipient: { name: "Ben", contact: null },
  recordedBy: { name: "Anna", contact: null },
  startedAt: new Date("2026-11-30"),
  ...overrides,
});

function renderQueue() {
  render(
    <UnconfirmedHoldingsQueueView
      rows={[row({}), row({ id: "h-2", gameTitle: "Catan", isLoan: false })]}
    />,
  );
}

describe("UnconfirmedHoldingsQueueView (#859)", () => {
  it("opens the game in a new tab from the button, not from the title", () => {
    renderQueue();

    const link = screen.getByRole("link", {
      name: "Azul in der Ludothek öffnen",
    });
    expect(link).toHaveAttribute("href", "/ludothek/azul");
    expect(link).toHaveAttribute("target", "_blank");
    expect(
      screen.queryByRole("link", { name: "Azul" }),
    ).not.toBeInTheDocument();
  });

  it("combines search and kind filter and can be reset by tapping again", () => {
    renderQueue();

    fireEvent.click(screen.getByRole("button", { name: "Ohne Ausleihe" }));
    expect(screen.queryByText("Azul")).not.toBeInTheDocument();
    expect(screen.getByText("Catan")).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText("Spiel suchen …"), {
      target: { value: "azu" },
    });
    expect(
      screen.getByText("Kein Treffer für Suche und Filter."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ohne Ausleihe" }));
    expect(screen.getByText("Azul")).toBeInTheDocument();
  });

  it("offers the preview only for a game with an image", () => {
    render(
      <UnconfirmedHoldingsQueueView
        rows={[row({ imageUrl: "https://example.org/a.jpg" })]}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Bild von Azul vergrößern" }),
    );

    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("makes the placeholder not clickable", () => {
    renderQueue();

    expect(
      screen.queryByRole("button", { name: /vergrößern/ }),
    ).not.toBeInTheDocument();
  });
});
