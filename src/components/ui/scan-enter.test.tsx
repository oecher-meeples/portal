import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { handleScanEnter } from "./scan-enter";

afterEach(cleanup);

function setup(clear: boolean) {
  const apply = vi.fn();
  render(
    <input
      aria-label="Scan"
      onKeyDown={(event) => handleScanEnter(event, apply, { clear })}
    />,
  );
  return { apply, input: screen.getByRole<HTMLInputElement>("textbox") };
}

describe("handleScanEnter", () => {
  it("markiert den Text standardmäßig", async () => {
    const { apply, input } = setup(false);
    await userEvent.type(input, "abc{Enter}");
    expect(apply).toHaveBeenCalledWith("abc");
    expect(input.value).toBe("abc");
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(3);
  });

  it("leert mit clear das Feld und übergibt den getrimmten Text", async () => {
    const { apply, input } = setup(true);
    await userEvent.type(input, "  abc {Enter}");
    expect(apply).toHaveBeenCalledWith("abc");
    expect(input.value).toBe("");
  });

  it("ignoriert mit clear leere Eingaben", async () => {
    const { apply, input } = setup(true);
    await userEvent.type(input, "   {Enter}");
    expect(apply).not.toHaveBeenCalled();
    expect(input.value).toBe("");
  });
});
