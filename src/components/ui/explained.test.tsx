import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { Explained } from "./explained";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function renderButton() {
  const onClick = vi.fn();
  render(
    <Explained text="Zählt als deine Ausleihe.">
      <button type="button" onClick={onClick}>
        Ausleihen
      </button>
    </Explained>,
  );
  return { onClick, button: screen.getByRole("button") };
}

/** jsdom kennt `pointerType` nicht — wie ein Finger bzw. die Maus melden. */
function pointerDown(target: Element, pointerType: "touch" | "mouse") {
  const event = new MouseEvent("pointerdown", { bubbles: true });
  Object.defineProperty(event, "pointerType", { value: pointerType });
  fireEvent(target, event);
}

describe("Explained (#853)", () => {
  it("shows the text on long press and books nothing", () => {
    const { onClick, button } = renderButton();

    pointerDown(button, "touch");
    act(() => vi.advanceTimersByTime(600));
    fireEvent.pointerUp(button);
    fireEvent.click(button);

    expect(screen.getByText("Zählt als deine Ausleihe.")).toBeInTheDocument();
    expect(onClick).not.toHaveBeenCalled();
  });

  it("keeps a short tap an ordinary click", () => {
    const { onClick, button } = renderButton();

    pointerDown(button, "touch");
    act(() => vi.advanceTimersByTime(100));
    fireEvent.pointerUp(button);
    fireEvent.click(button);

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("does not turn a slow mouse click into a long press", () => {
    const { onClick, button } = renderButton();

    pointerDown(button, "mouse");
    act(() => vi.advanceTimersByTime(600));
    fireEvent.pointerUp(button);
    fireEvent.click(button);

    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
