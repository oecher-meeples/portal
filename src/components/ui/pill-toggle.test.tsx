import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PillToggle } from "@/components/ui/pill-toggle";

const options = [
  { value: "a", label: "Freitag, den 04.12." },
  { value: "b", label: "Samstag, den 05.12." },
];

let observers: (() => void)[] = [];
let scrollWidth = 100;
let clientWidth = 300;

beforeEach(() => {
  observers = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(cb: () => void) {
        observers.push(cb);
      }
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockImplementation(
    () => scrollWidth,
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(
    () => clientWidth,
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("PillToggle overflow=dropdown (#915)", () => {
  it("shows pills with aria-current on the active one when they fit", () => {
    scrollWidth = 100;
    clientWidth = 300;
    render(
      <PillToggle
        overflow="dropdown"
        ariaLabel="Tag auswählen"
        options={options}
        value="b"
        onChange={vi.fn()}
      />,
    );

    const group = screen.getByRole("group", { name: "Tag auswählen" });
    expect(group).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Samstag, den 05.12." }),
    ).toHaveAttribute("aria-current", "true");
    expect(
      screen.getByRole("button", { name: "Freitag, den 04.12." }),
    ).not.toHaveAttribute("aria-current");
  });

  it("switches to a dropdown with the active label when the pills do not fit", async () => {
    scrollWidth = 500;
    clientWidth = 200;
    const onChange = vi.fn();
    render(
      <PillToggle
        overflow="dropdown"
        ariaLabel="Tag auswählen"
        options={options}
        value="a"
        onChange={onChange}
      />,
    );

    const trigger = screen.getByRole("button", { name: "Tag auswählen" });
    expect(trigger).toHaveTextContent("Freitag, den 04.12.");
    await userEvent.click(trigger);
    await userEvent.click(
      await screen.findByRole("menuitemradio", { name: "Samstag, den 05.12." }),
    );
    expect(onChange).toHaveBeenCalledWith("b");
  });

  it("without the prop it stays a plain pill group (PreviewTierSwitcher)", () => {
    render(
      <PillToggle
        ariaLabel="Ansicht"
        options={options}
        value="a"
        onChange={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Freitag, den 04.12." }),
    ).not.toHaveAttribute("aria-current");
  });
});
