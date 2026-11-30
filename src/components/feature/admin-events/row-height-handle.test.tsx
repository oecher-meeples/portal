import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { RowHeightHandle } from "./row-height-handle";

afterEach(cleanup);

describe("RowHeightHandle (#834)", () => {
  it("has the row-resize cursor and spreads the drag over all rows", () => {
    const onChange = vi.fn();
    render(
      <RowHeightHandle rowHeight={100} rowCount={4} onChange={onChange} />,
    );
    const handle = screen.getByRole("separator");
    expect(handle).toHaveClass("cursor-ns-resize");

    fireEvent.pointerDown(handle, { clientY: 500 });
    fireEvent.pointerMove(window, { clientY: 580 });
    expect(onChange).toHaveBeenLastCalledWith(120); // 100 + 80 / 4

    fireEvent.pointerMove(window, { clientY: 5000 });
    expect(onChange).toHaveBeenLastCalledWith(240); // Obergrenze
    fireEvent.pointerMove(window, { clientY: -5000 });
    expect(onChange).toHaveBeenLastCalledWith(48); // Untergrenze
  });

  it("stops following the pointer after release", () => {
    const onChange = vi.fn();
    render(
      <RowHeightHandle rowHeight={100} rowCount={1} onChange={onChange} />,
    );
    fireEvent.pointerDown(screen.getByRole("separator"), { clientY: 0 });
    fireEvent.pointerUp(window);
    onChange.mockClear();
    fireEvent.pointerMove(window, { clientY: 50 });
    expect(onChange).not.toHaveBeenCalled();
  });
});
