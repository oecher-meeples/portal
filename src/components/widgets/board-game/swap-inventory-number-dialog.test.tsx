import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SwapInventoryNumberSuggestion } from "./swap-inventory-number-dialog";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
const loadMock = vi.fn();
const swapMock = vi.fn();
vi.mock("@/lib/ludothek/inventory-number-swap", () => ({
  loadSwapCopies: () => loadMock(),
  swapInventoryNumbers: (...args: unknown[]) => swapMock(...args),
}));

const COPIES = [
  { id: "a", boardGameId: "g1", title: "Knatsch", inventoryNumber: 1 },
  { id: "b", boardGameId: "g2", title: "Azul", inventoryNumber: 2 },
];

beforeEach(() => {
  vi.clearAllMocks();
  loadMock.mockResolvedValue({ success: true, copies: COPIES });
  swapMock.mockResolvedValue({ success: true });
});
afterEach(cleanup);

const suggestion = () =>
  render(
    <SwapInventoryNumberSuggestion boardGameId="g1" otherBoardGameId="g2" />,
  );

describe("Inventarnummern tauschen (#1064)", () => {
  it("shows before and after and swaps on confirmation", async () => {
    suggestion();

    await userEvent.click(
      await screen.findByRole("button", { name: /Inventarnummern tauschen/ }),
    );
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(
      ["„Knatsch“: inv-1 → inv-2", "„Azul“: inv-2 → inv-1"],
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Nummern tauschen" }),
    );

    await waitFor(() =>
      expect(swapMock).toHaveBeenCalledWith(COPIES[0], COPIES[1]),
    );
  });

  it("suggests nothing without permission", async () => {
    loadMock.mockResolvedValue({ error: "Keine Berechtigung." });
    const { container } = suggestion();

    await waitFor(() => expect(loadMock).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });
});
