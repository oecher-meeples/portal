import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CoverBackfillButton } from "./cover-backfill-button";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
const batchMock = vi.fn();
vi.mock("@/lib/ludothek/board-game-cover-backfill", () => ({
  rehostBoardGameCoverBatch: (...args: unknown[]) => batchMock(...args),
}));

beforeEach(() => batchMock.mockReset());
afterEach(cleanup);

describe("CoverBackfillButton (#1061)", () => {
  it("is hidden when no cover is pending", () => {
    const { container } = render(<CoverBackfillButton pendingCount={0} />);
    expect(container.firstChild).toBeNull();
  });

  it("runs batch after batch and sums up the result", async () => {
    batchMock
      .mockResolvedValueOnce({
        success: true,
        stored: 9,
        failed: 1,
        nextCursor: "game-10",
      })
      .mockResolvedValueOnce({
        success: true,
        stored: 2,
        failed: 0,
        nextCursor: null,
      });
    render(<CoverBackfillButton pendingCount={12} />);

    await userEvent.click(
      screen.getByRole("button", { name: "Cover nachladen (12)" }),
    );

    expect((await screen.findByRole("status")).textContent).toBe(
      "11 übernommen, 1 nicht ladbar",
    );
    expect(batchMock.mock.calls).toEqual([[null], ["game-10"]]);
  });

  it("shows an error from the action", async () => {
    batchMock.mockResolvedValue({ error: "Keine Berechtigung." });
    render(<CoverBackfillButton pendingCount={1} />);

    await userEvent.click(screen.getByRole("button"));

    expect(await screen.findByText("Keine Berechtigung.")).toBeTruthy();
  });
});
