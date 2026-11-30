import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SlotContextMenu } from "./slot-context-menu";

afterEach(cleanup);

const options = [
  { helperId: "h1", displayName: "Anna" },
  { helperId: "h2", displayName: "Ben" },
];

function setup(opts = options) {
  const onBook = vi.fn();
  const onClose = vi.fn();
  render(
    <SlotContextMenu
      x={10}
      y={10}
      slotLabel="10:00 – 12:00"
      options={opts}
      onBook={onBook}
      onClose={onClose}
    />,
  );
  return { onBook, onClose };
}

describe("SlotContextMenu (#826)", () => {
  it("lists the bookable helpers", () => {
    setup();
    expect(screen.getByRole("menuitem", { name: "Anna" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Ben" })).toBeInTheDocument();
  });

  it("books only after the confirmation", () => {
    const { onBook, onClose } = setup();

    fireEvent.click(screen.getByRole("menuitem", { name: "Anna" }));
    expect(onBook).not.toHaveBeenCalled();
    expect(
      screen.getByText(/von 10:00 – 12:00 einbuchen\?/),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Einbuchen" }));
    expect(onBook).toHaveBeenCalledWith(options[0]);
    expect(onClose).toHaveBeenCalled();
  });

  it("goes back to the list on Abbrechen", () => {
    const { onBook } = setup();
    fireEvent.click(screen.getByRole("menuitem", { name: "Anna" }));
    fireEvent.click(screen.getByRole("button", { name: "Abbrechen" }));
    expect(onBook).not.toHaveBeenCalled();
    expect(screen.getByRole("menuitem", { name: "Ben" })).toBeInTheDocument();
  });

  it("closes on Escape and shows a hint without candidates", () => {
    const { onClose } = setup([]);
    expect(
      screen.getByText("Niemand für diesen Slot verfügbar."),
    ).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });
});
