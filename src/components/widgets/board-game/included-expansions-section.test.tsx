import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IncludedExpansionsSection } from "./included-expansions-section";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
const loadMock = vi.fn();
const setMock = vi.fn();
vi.mock("@/lib/ludothek/copy-expansions", () => ({
  loadCopyExpansionOptions: (...args: unknown[]) => loadMock(...args),
  setCopyExpansion: (...args: unknown[]) => setMock(...args),
}));

const OPTION = {
  expansionId: null,
  bggId: 12,
  title: "Desert",
  included: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  loadMock.mockResolvedValue({
    success: true,
    options: [OPTION],
    bggError: null,
  });
  setMock.mockResolvedValue({ success: true });
});
afterEach(cleanup);

describe("IncludedExpansionsSection (#1068)", () => {
  it("switches an expansion on and reloads", async () => {
    render(<IncludedExpansionsSection copyId="copy" />);

    await userEvent.click(await screen.findByRole("switch"));

    expect(setMock).toHaveBeenCalledWith("copy", OPTION, true);
    await waitFor(() => expect(loadMock).toHaveBeenCalledTimes(2));
  });

  it("shows nothing without expansions", async () => {
    loadMock.mockResolvedValue({ success: true, options: [], bggError: null });
    const { container } = render(<IncludedExpansionsSection copyId="copy" />);

    await waitFor(() => expect(loadMock).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });
});
