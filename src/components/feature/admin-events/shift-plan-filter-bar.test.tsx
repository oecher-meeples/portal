import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ShiftPlanFilterBar } from "./shift-plan-filter-bar";
import { NO_PLAN_FILTERS } from "@/lib/events/shift-plan-filter";

afterEach(cleanup);

describe("ShiftPlanFilterBar (#914)", () => {
  it("has both switches off by default and toggles them independently", () => {
    const onChange = vi.fn();
    render(
      <ShiftPlanFilterBar filters={NO_PLAN_FILTERS} onChange={onChange} />,
    );

    const [full, above] = screen.getAllByRole("switch");
    expect(full).not.toBeChecked();
    expect(above).not.toBeChecked();

    fireEvent.click(full);
    expect(onChange).toHaveBeenCalledWith({
      hideFullRoles: true,
      hideAboveAverage: false,
    });
    fireEvent.click(above);
    expect(onChange).toHaveBeenLastCalledWith({
      hideFullRoles: false,
      hideAboveAverage: true,
    });
  });
});
