import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  LudothekSortControl,
  rememberSort,
  useRestoreStoredSort,
} from "./ludothek-sort";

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
  it("shows six buttons on a wide viewport and reports clicks", () => {
    const onSelect = vi.fn();
    render(<LudothekSortControl sort={undefined} onSelect={onSelect} />);

    for (const label of [
      "A–Z",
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

describe("gemerkte Sortierung (#809)", () => {
  function Harness({
    urlHasSort,
    restore,
  }: {
    urlHasSort: boolean;
    restore: (sort: unknown) => void;
  }) {
    useRestoreStoredSort(urlHasSort, restore);
    return null;
  }

  afterEach(() => localStorage.clear());

  it("restores a stored non-default sort when the URL has none", () => {
    rememberSort({ key: "popular", dir: "asc" });
    const restore = vi.fn();
    render(<Harness urlHasSort={false} restore={restore} />);
    expect(restore).toHaveBeenCalledWith({ key: "popular", dir: "asc" });
  });

  it("lets the URL win, ignores the default and invalid values", () => {
    const restore = vi.fn();
    rememberSort({ key: "popular", dir: "asc" });
    render(<Harness urlHasSort restore={restore} />);
    cleanup();
    rememberSort({ key: "new", dir: "desc" });
    render(<Harness urlHasSort={false} restore={restore} />);
    cleanup();
    localStorage.setItem("ludothek-sort", "kaputt");
    render(<Harness urlHasSort={false} restore={restore} />);
    expect(restore).not.toHaveBeenCalled();
  });
});
