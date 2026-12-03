import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { SlotContextMenu, type SlotMenuOption } from "./slot-context-menu";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const options: SlotMenuOption[] = [
  {
    helperId: "h1",
    displayName: "Anna",
    profilePictureUrl: "https://example.test/anna.png",
  },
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
      helperLoad={{
        minutesByHelper: { h1: 0, h2: 240 },
        averageMinutes: 120,
        byDay: {},
        offeredRangeByDate: {},
      }}
      onBook={onBook}
      onClose={onClose}
    />,
  );
  return { onBook, onClose };
}

describe("SlotContextMenu (#826, #828)", () => {
  it("lists the bookable helpers, with a small picture when available", () => {
    setup();
    expect(screen.getByRole("menuitem", { name: /^Anna/ })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /^Ben/ })).toBeInTheDocument();
    expect(document.querySelectorAll("img")).toHaveLength(1);
  });

  it("shows a utilization dot behind every name (#832)", () => {
    setup();
    expect(
      screen.getAllByRole("img", { name: /Gesamtauslastung/ }),
    ).toHaveLength(2);
  });

  it("sorts the helpers by utilization, lowest first (#833)", () => {
    const onClose = vi.fn();
    render(
      <SlotContextMenu
        x={0}
        y={0}
        slotLabel="10:00 – 12:00"
        options={[
          { helperId: "a", displayName: "Anna" },
          { helperId: "b", displayName: "Ben" },
          { helperId: "c", displayName: "Cem" },
        ]}
        helperLoad={{
          minutesByHelper: { a: 300, b: 60, c: 60 },
          averageMinutes: 120,
          byDay: {},
          offeredRangeByDate: {},
        }}
        onBook={vi.fn()}
        onClose={onClose}
      />,
    );
    expect(
      screen.getAllByRole("menuitem").map((item) => item.textContent),
    ).toEqual(["Ben", "Cem", "Anna"]);
  });

  it("books directly on click, without a confirmation", () => {
    const { onBook, onClose } = setup();

    fireEvent.click(screen.getByRole("menuitem", { name: /^Ben/ }));

    expect(onBook).toHaveBeenCalledWith(options[1]);
    expect(onClose).toHaveBeenCalled();
  });

  it("opens the picture preview on long press instead of booking", () => {
    const { onBook } = setup();
    const anna = screen.getByRole("menuitem", { name: /^Anna/ });

    fireEvent.pointerDown(anna);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    fireEvent.pointerUp(anna);
    fireEvent.click(anna);

    expect(screen.getByAltText("Anna")).toBeInTheDocument();
    expect(onBook).not.toHaveBeenCalled();
  });

  it("does not open a preview for a short press or without a picture", () => {
    const { onBook } = setup();
    const anna = screen.getByRole("menuitem", { name: /^Anna/ });
    fireEvent.pointerDown(anna);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    fireEvent.pointerUp(anna);
    fireEvent.click(anna);
    expect(screen.queryByAltText("Anna")).toBeNull();
    expect(onBook).toHaveBeenCalledWith(options[0]);

    const ben = screen.getByRole("menuitem", { name: /^Ben/ });
    fireEvent.pointerDown(ben);
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(screen.queryByAltText("Ben")).toBeNull();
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
