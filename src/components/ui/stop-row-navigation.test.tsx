import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createPortal } from "react-dom";
import { StopRowNavigation } from "@/components/ui/stop-row-navigation";

afterEach(cleanup);

function renderInRow(onRowClick: () => void) {
  render(
    <div onClick={onRowClick}>
      <StopRowNavigation>
        <button type="button">Aktion</button>
        {createPortal(
          <input type="checkbox" aria-label="Im Dialog" />,
          document.body,
        )}
      </StopRowNavigation>
    </div>,
  );
}

describe("StopRowNavigation", () => {
  it("prevents navigation for clicks inside the wrapper", () => {
    const onRowClick = vi.fn();
    renderInRow(onRowClick);

    // `fireEvent` liefert `false`, wenn `preventDefault()` aufgerufen wurde.
    expect(fireEvent.click(screen.getByRole("button"))).toBe(false);
    expect(onRowClick).not.toHaveBeenCalled();
  });

  it("keeps the default action for clicks in portaled dialogs (#851)", () => {
    const onRowClick = vi.fn();
    renderInRow(onRowClick);
    const checkbox = screen.getByRole("checkbox");

    fireEvent.click(checkbox);

    expect((checkbox as HTMLInputElement).checked).toBe(true);
    expect(onRowClick).not.toHaveBeenCalled();
  });
});
