import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EanField } from "@/components/widgets/board-game/ean-field";

vi.mock("@/lib/ludothek/ean-search", () => ({
  searchEanForBoardGame: vi.fn(),
}));

afterEach(cleanup);

describe("EanField mit Handscanner (#1076)", () => {
  it("rejects a copy label instead of storing it as EAN", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<EanField idPrefix="test" values={[]} onChange={onChange} />);
    const input = screen.getByRole("textbox");

    await user.type(input, "https://short.oecher-meeples.org/inv-161{Enter}");

    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue("inv-161");
    expect(
      screen.getByText("inv-161 ist ein Etikett-Code, keine EAN."),
    ).toBeVisible();
  });
});
