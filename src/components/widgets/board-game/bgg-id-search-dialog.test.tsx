import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BggIdSearchDialog } from "@/components/widgets/board-game/bgg-id-search-dialog";

const searchBggGamesActionMock = vi.fn();
const loadBggImagesActionMock = vi.fn().mockResolvedValue({});
vi.mock("@/lib/ludothek/board-games-bgg-import", () => ({
  searchBggGamesAction: (...args: unknown[]) =>
    searchBggGamesActionMock(...args),
  loadBggImagesAction: (...args: unknown[]) => loadBggImagesActionMock(...args),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("BggIdSearchDialog", () => {
  it("disables the trigger when the title is blank", () => {
    render(<BggIdSearchDialog title="" onSelect={vi.fn()} />);

    expect(
      screen.getByRole("button", { name: "BGG-ID per Namenssuche finden" }),
    ).toBeDisabled();
  });

  it("shows title and year per hit", async () => {
    const user = userEvent.setup();
    searchBggGamesActionMock.mockResolvedValue({
      success: true,
      results: [
        { bggId: 342942, title: "Ark Nova", yearPublished: 2021 },
        { bggId: 12345, title: "Ark Nova: Marschmoor", yearPublished: 2023 },
      ],
    });

    render(<BggIdSearchDialog title="Ark Nova" onSelect={vi.fn()} />);

    await user.click(
      screen.getByRole("button", { name: "BGG-ID per Namenssuche finden" }),
    );

    await screen.findByText("Ark Nova");
    expect(screen.getByText("2021")).toBeInTheDocument();
    expect(screen.getByText("Ark Nova: Marschmoor")).toBeInTheDocument();
    expect(screen.getByText("2023")).toBeInTheDocument();
    expect(searchBggGamesActionMock).toHaveBeenCalledWith("Ark Nova");
  });

  it("selects a hit via double-click and confirms immediately", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    searchBggGamesActionMock.mockResolvedValue({
      success: true,
      results: [{ bggId: 342942, title: "Ark Nova", yearPublished: 2021 }],
    });

    render(<BggIdSearchDialog title="Ark Nova" onSelect={onSelect} />);

    await user.click(
      screen.getByRole("button", { name: "BGG-ID per Namenssuche finden" }),
    );

    const row = await screen.findByText("Ark Nova");
    await user.dblClick(row);

    expect(onSelect).toHaveBeenCalledWith("342942");
  });

  it("selects a hit via click and confirms via the Übernehmen button", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    searchBggGamesActionMock.mockResolvedValue({
      success: true,
      results: [{ bggId: 342942, title: "Ark Nova", yearPublished: 2021 }],
    });

    render(<BggIdSearchDialog title="Ark Nova" onSelect={onSelect} />);

    await user.click(
      screen.getByRole("button", { name: "BGG-ID per Namenssuche finden" }),
    );

    const confirmButton = screen.getByRole("button", { name: "Übernehmen" });
    expect(confirmButton).toBeDisabled();

    await user.click(await screen.findByText("Ark Nova"));
    expect(confirmButton).toBeEnabled();

    await user.click(confirmButton);

    expect(onSelect).toHaveBeenCalledWith("342942");
  });

  it("shows an error when nothing is found", async () => {
    const user = userEvent.setup();
    searchBggGamesActionMock.mockResolvedValue({ success: true, results: [] });

    render(<BggIdSearchDialog title="Unbekanntes Spiel" onSelect={vi.fn()} />);

    await user.click(
      screen.getByRole("button", { name: "BGG-ID per Namenssuche finden" }),
    );

    expect(
      await screen.findByText("Keine Treffer auf BoardGameGeek gefunden."),
    ).toBeInTheDocument();
  });

  it("shows a speaking error instead of the hit list when the search fails", async () => {
    const user = userEvent.setup();
    searchBggGamesActionMock.mockResolvedValue({
      success: false,
      error:
        "BoardGameGeek ist aktuell nicht erreichbar. Bitte später erneut versuchen.",
    });

    render(<BggIdSearchDialog title="Ark Nova" onSelect={vi.fn()} />);

    await user.click(
      screen.getByRole("button", { name: "BGG-ID per Namenssuche finden" }),
    );

    expect(
      await screen.findByText(
        "BoardGameGeek ist aktuell nicht erreichbar. Bitte später erneut versuchen.",
      ),
    ).toBeInTheDocument();
  });
});

const TRIGGER = { name: "BGG-ID per Namenssuche finden" };
const hits = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    bggId: index + 1,
    title: `Spiel ${index + 1}`,
    yearPublished: 2000 + index,
  }));

describe("BggIdSearchDialog: erneute Suche, Filter und Bilder", () => {
  it("offers another name after no hits and searches it with Enter (#1059)", async () => {
    const user = userEvent.setup();
    searchBggGamesActionMock
      .mockResolvedValueOnce({ success: true, results: [] })
      .mockResolvedValueOnce({ success: true, results: hits(1) });
    render(<BggIdSearchDialog title="Mepple Land" onSelect={vi.fn()} />);

    await user.click(screen.getByRole("button", TRIGGER));
    const input = await screen.findByLabelText("Mit anderem Namen suchen");
    expect(input).toHaveValue("Mepple Land");
    await user.clear(input);
    await user.type(input, "Meeple Land{Enter}");

    expect(await screen.findByText("Spiel 1")).toBeInTheDocument();
    expect(searchBggGamesActionMock).toHaveBeenLastCalledWith("Meeple Land");
    expect(screen.getByText(/Treffer für „Meeple Land“/)).toBeInTheDocument();
  });

  it("filters more than five hits by title or year (#1057)", async () => {
    const user = userEvent.setup();
    searchBggGamesActionMock.mockResolvedValue({
      success: true,
      results: hits(6),
    });
    render(<BggIdSearchDialog title="Spiel" onSelect={vi.fn()} />);

    await user.click(screen.getByRole("button", TRIGGER));
    await user.type(await screen.findByPlaceholderText(/filtern/), "2003");

    expect(screen.getByText("Spiel 4")).toBeInTheDocument();
    expect(screen.queryByText("Spiel 1")).not.toBeInTheDocument();
  });

  it("shows no filter field for five hits", async () => {
    const user = userEvent.setup();
    searchBggGamesActionMock.mockResolvedValue({
      success: true,
      results: hits(5),
    });
    render(<BggIdSearchDialog title="Spiel" onSelect={vi.fn()} />);

    await user.click(screen.getByRole("button", TRIGGER));
    await screen.findByText("Spiel 5");

    expect(screen.queryByPlaceholderText(/filtern/)).not.toBeInTheDocument();
  });

  it("enlarges a hit image without taking the hit (#1067)", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    searchBggGamesActionMock.mockResolvedValue({
      success: true,
      results: hits(1),
    });
    loadBggImagesActionMock.mockResolvedValue({
      1: "https://cf.geekdo-images.com/a.jpg",
    });
    render(<BggIdSearchDialog title="Spiel" onSelect={onSelect} />);

    await user.click(screen.getByRole("button", TRIGGER));
    await user.dblClick(
      await screen.findByRole("button", {
        name: "Bild von Spiel 1 vergrößern",
      }),
    );

    expect(onSelect).not.toHaveBeenCalled();
    expect(loadBggImagesActionMock).toHaveBeenCalledWith([1]);
  });

  it("stays usable when loading the images fails (#1067)", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    searchBggGamesActionMock.mockResolvedValue({
      success: true,
      results: hits(1),
    });
    loadBggImagesActionMock.mockRejectedValue(new Error("offline"));
    render(<BggIdSearchDialog title="Spiel" onSelect={onSelect} />);

    await user.click(screen.getByRole("button", TRIGGER));
    await user.dblClick(await screen.findByText("Spiel 1"));

    expect(onSelect).toHaveBeenCalledWith("1");
  });
});
