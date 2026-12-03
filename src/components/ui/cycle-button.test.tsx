import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CycleButton } from "./cycle-button";

afterEach(cleanup);

const STATES = [
  { value: "alle", label: "alle" },
  { value: "mit", label: "mit EAN" },
  { value: "ohne", label: "ohne EAN" },
];

describe("CycleButton", () => {
  it("shows the label and the current state", () => {
    render(
      <CycleButton
        label="EAN"
        states={STATES}
        value="mit"
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByText("EAN")).toBeInTheDocument();
    expect(screen.getByText("mit EAN")).toBeInTheDocument();
  });

  it.each([
    ["alle", "mit"],
    ["mit", "ohne"],
    ["ohne", "alle"],
  ])("moves from %s to %s on click", (from, to) => {
    const onChange = vi.fn();
    render(
      <CycleButton
        label="EAN"
        states={STATES}
        value={from}
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole("button"));

    expect(onChange).toHaveBeenCalledWith(to);
  });

  it("falls back to the first state for an unknown value", () => {
    render(
      <CycleButton label="EAN" states={STATES} value="x" onChange={vi.fn()} />,
    );

    expect(screen.getByRole("button")).toHaveAccessibleName(
      "EAN: alle. Klicken zum Weiterschalten.",
    );
  });
});
