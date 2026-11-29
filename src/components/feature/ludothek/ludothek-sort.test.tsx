import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { LudothekSortControl } from "./ludothek-sort";

function mockViewport(narrow: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: narrow && query.includes("max-width"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as never;
}

afterEach(() => {
  cleanup();
  // @ts-expect-error jsdom hat kein matchMedia — zurück auf den Ausgangszustand
  delete window.matchMedia;
});

describe("LudothekSortControl", () => {
  it("shows five buttons on a wide viewport and reports clicks", () => {
    const onSelect = vi.fn();
    render(<LudothekSortControl sort={undefined} onSelect={onSelect} />);

    for (const label of [
      "Neu",
      "Beliebt",
      "Hot",
      "BGG Wertung",
      "Komplexität",
    ]) {
      expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole("button", { name: "BGG Wertung" }));
    expect(onSelect).toHaveBeenCalledWith("rating");
  });

  it("marks the active sort and shows its direction", () => {
    render(
      <LudothekSortControl
        sort={{ key: "hot", dir: "asc" }}
        onSelect={vi.fn()}
      />,
    );
    const active = screen.getByRole("button", { name: /Hot/ });
    expect(active).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("aufsteigend")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Neu" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("collapses into a single menu button on a narrow viewport", async () => {
    mockViewport(true);
    render(<LudothekSortControl sort={undefined} onSelect={vi.fn()} />);

    expect(
      await screen.findByRole("button", { name: "Sortieren" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Beliebt" })).toBeNull();
  });
});
