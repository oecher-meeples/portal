import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { TitleCorrectionsView } from "./title-corrections-view";
import type { TitleCorrectionRow } from "@/lib/ludothek/title-corrections";

vi.mock("@/components/widgets/board-game/merge-board-game-dialog", () => ({
  MergeBoardGameDialog: ({ boardGameTitle }: { boardGameTitle: string }) => (
    <div>merge-dialog:{boardGameTitle}</div>
  ),
}));

afterEach(cleanup);

const ROWS: TitleCorrectionRow[] = [
  {
    id: "a",
    slug: "carcassonne",
    title: "Carcassonne",
    secondaryTitle: "Die Burg",
    imageUrl: null,
    issues: ["noImage"],
  },
  {
    id: "b",
    slug: "azul",
    title: "Azul",
    secondaryTitle: null,
    imageUrl: "azul.jpg",
    issues: ["noEan", "copyWithoutVersion"],
  },
];

describe("TitleCorrectionsView (#893)", () => {
  it("shows per entry what is missing", () => {
    render(<TitleCorrectionsView rows={ROWS} />);

    const [carcassonne, azul] = screen.getAllByRole("listitem");
    expect(within(carcassonne!).getByText("Kein Bild")).toBeInTheDocument();
    expect(within(azul!).getByText("Keine EAN")).toBeInTheDocument();
    expect(
      within(azul!).getByText("Exemplar ohne Version"),
    ).toBeInTheDocument();
  });

  it("searches main and secondary title", () => {
    render(<TitleCorrectionsView rows={ROWS} />);

    fireEvent.change(screen.getByPlaceholderText("Titel suchen …"), {
      target: { value: "burg" },
    });

    expect(screen.getByText("Carcassonne")).toBeInTheDocument();
    expect(screen.queryByText("Azul")).not.toBeInTheDocument();
  });

  it("filters by a missing item", () => {
    render(<TitleCorrectionsView rows={ROWS} />);

    const filter = screen.getByRole("group", {
      name: "Nach fehlenden Angaben filtern",
    });
    fireEvent.click(
      within(filter).getByRole("button", { name: "Exemplar ohne Version" }),
    );

    expect(screen.getByText("Azul")).toBeInTheDocument();
    expect(screen.queryByText("Carcassonne")).not.toBeInTheDocument();
  });

  it("opens the merge dialog from the entry's menu", async () => {
    render(<TitleCorrectionsView rows={ROWS} />);

    fireEvent.click(screen.getByRole("button", { name: "Aktionen für Azul" }));
    fireEvent.click(await screen.findByText("Zusammenführen mit …"));

    expect(screen.getByText("merge-dialog:Azul")).toBeInTheDocument();
  });
});
