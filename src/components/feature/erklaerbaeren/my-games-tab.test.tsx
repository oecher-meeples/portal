import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }),
}));

const addExplainerGame = vi.fn().mockResolvedValue({ success: true });
const removeExplainerGame = vi.fn().mockResolvedValue({ success: true });
const searchExplainerCandidatesAction = vi.fn().mockResolvedValue([
  {
    boardGameId: "g-9",
    boardGameTitle: "Azul",
    secondaryTitle: "Azul – Die Fliesen",
    imageUrl: null,
    slug: "azul",
    isExpansion: false,
    wanted: false,
    level: null,
  },
]);
vi.mock("@/lib/explainer/actions", () => ({
  addExplainerGame: (...a: unknown[]) => addExplainerGame(...a),
  removeExplainerGame: (...a: unknown[]) => removeExplainerGame(...a),
  searchExplainerCandidatesAction: (...a: unknown[]) =>
    searchExplainerCandidatesAction(...a),
}));

const { MyGamesTab } = await import("./my-games-tab");

const GAMES = [
  {
    boardGameId: "g-1",
    boardGameTitle: "Wingspan",
    imageUrl: null,
    slug: "wingspan",
    secondaryTitle: null,
    isExpansion: false,
    wanted: true,
    level: null,
  },
  {
    boardGameId: "g-2",
    boardGameTitle: "Ahnen",
    imageUrl: null,
    slug: "ahnen",
    secondaryTitle: null,
    isExpansion: true,
    wanted: false,
    level: "BY_HEART" as const,
  },
];

describe("MyGamesTab (#663)", () => {
  it("renders exclusive filter links, Relevante active by default", () => {
    render(<MyGamesTab games={GAMES} filter="relevant" />);

    const links = screen
      .getAllByRole("link")
      .filter((l) => l.closest("nav"))
      .map((l) => [l.textContent, l.getAttribute("href")]);
    expect(links).toEqual([
      ["Relevante", "/erklaerbaeren"],
      ["Meine", "/erklaerbaeren?filter=meine"],
      ["Gesucht", "/erklaerbaeren?filter=gesucht"],
      ["Bekannte", "/erklaerbaeren?filter=bekannte"],
    ]);
    expect(screen.getByRole("link", { name: "Relevante" })).toHaveClass(
      "bg-primary",
    );
    expect(screen.getByRole("link", { name: "Gesucht" })).not.toHaveClass(
      "bg-primary",
    );
  });

  it("links titles to the game detail page, shows expansion and wanted badges", () => {
    render(<MyGamesTab games={GAMES} filter="relevant" />);

    expect(screen.getByRole("link", { name: /Wingspan/ })).toHaveAttribute(
      "href",
      "/ludothek/wingspan",
    );
    expect(screen.getByText("Erweiterung")).toBeInTheDocument();
    expect(screen.getByText("Erklärer gesucht")).toBeInTheDocument();
  });

  it("dims the slider for a game without a level; first pick creates it", async () => {
    render(<MyGamesTab games={GAMES} filter="wanted" />);

    expect(
      screen.getByText("Noch kein Niveau eingetragen"),
    ).toBeInTheDocument();
    const [sehrSicher] = screen.getAllByRole("button", {
      name: "Sehr sicher",
    });
    await userEvent.click(sehrSicher);

    expect(addExplainerGame).toHaveBeenCalledWith("g-1", "WITHOUT_MANUAL");
  });

  it("changes an existing level via the slider", async () => {
    render(<MyGamesTab games={GAMES} filter="known" />);

    await userEvent.click(
      screen.getAllByRole("button", { name: "Mit Anleitung" })[1],
    );

    expect(addExplainerGame).toHaveBeenCalledWith("g-2", "WITH_MANUAL");
  });

  it("removes only my level via the X button; disabled without a level", async () => {
    render(<MyGamesTab games={GAMES} filter="relevant" />);

    const [wingspanX, ahnenX] = screen.getAllByRole("button", {
      name: "Als Erklärer abmelden",
    });
    expect(wingspanX).toBeDisabled();
    await userEvent.click(ahnenX);

    expect(removeExplainerGame).toHaveBeenCalledWith("g-2");
  });

  it("filters the list while typing and resets with × (#1062)", async () => {
    render(<MyGamesTab games={GAMES} filter="relevant" />);

    await userEvent.type(screen.getByPlaceholderText(/Spiel suchen/), "wing");

    expect(screen.getByRole("link", { name: /Wingspan/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Ahnen/ })).toBeNull();

    await userEvent.click(
      screen.getByRole("button", { name: "Suche zurücksetzen" }),
    );
    expect(screen.getByRole("link", { name: /Ahnen/ })).toBeInTheDocument();
  });

  it("offers the level picker for another game and saves only a chosen level (#1062)", async () => {
    render(<MyGamesTab games={[]} filter="relevant" />);
    const input = screen.getByPlaceholderText(/Spiel suchen/);

    await userEvent.type(input, "azu");
    await userEvent.click(
      await screen.findByRole(
        "button",
        { name: /Azul.*Die Fliesen/ },
        { timeout: 2000 },
      ),
    );

    expect(addExplainerGame).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Sehr sicher" }));

    expect(addExplainerGame).toHaveBeenCalledWith("g-9", "WITHOUT_MANUAL");
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "„Azul“ eingetragen",
      ),
    );
    expect(input).toHaveValue("azu");
    expect(searchExplainerCandidatesAction).toHaveBeenCalledWith("azu", []);
  });

  it("explains the active filter below the filter pills", () => {
    render(<MyGamesTab games={[]} filter="mine" />);

    expect(
      screen.getByText(
        "Deine importierten BGG-Spiele, auch ohne eingetragenes Niveau.",
      ),
    ).toBeInTheDocument();
  });

  it("shows a filter-specific empty state", () => {
    render(<MyGamesTab games={[]} filter="wanted" />);

    expect(
      screen.getByText("Für kein Spiel werden gerade Erklärer gesucht."),
    ).toBeInTheDocument();
  });
});
