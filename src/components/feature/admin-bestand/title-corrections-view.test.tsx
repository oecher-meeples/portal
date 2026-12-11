import "@testing-library/jest-dom/vitest";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TitleCorrectionsView } from "./title-corrections-view";
import {
  correctionCopy,
  correctionRow,
} from "@/lib/ludothek/title-corrections.fixtures";

vi.mock("@/lib/ludothek/inventory-number-swap", () => ({
  loadSwapCopies: vi.fn().mockResolvedValue({ error: "Keine Berechtigung." }),
  swapInventoryNumbers: vi.fn(),
}));
vi.mock("@/components/widgets/board-game/copy-title-without-bgg", () => ({
  CopyTitleWithoutBgg: () => <button>Kopie anlegen (ohne BGG)</button>,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const changeEansMock = vi.fn();
const saveBggIdMock = vi.fn();
vi.mock("@/lib/ludothek/title-correction-actions", () => ({
  changeTitleEans: (...args: unknown[]) => changeEansMock(...args),
  saveTitleBggId: (...args: unknown[]) => saveBggIdMock(...args),
  resolveCopyForEanScan: vi.fn(),
}));
const updateCopyMock = vi.fn();
vi.mock("@/lib/ludothek/game-copies", () => ({
  updateGameCopy: (...args: unknown[]) => updateCopyMock(...args),
  deinventoriseGameCopy: vi.fn(),
}));
const titleForEditMock = vi.fn();
vi.mock("@/lib/ludothek/board-games", () => ({
  getBoardGameTitleForEdit: (...args: unknown[]) => titleForEditMock(...args),
}));
vi.mock("@/lib/ludothek/taxonomy/version-actions", () => ({
  getBoardGameEditions: vi.fn().mockResolvedValue([]),
  getUnsavedBggVersions: vi
    .fn()
    .mockResolvedValue({ status: "ok", versions: [] }),
}));
vi.mock("@/lib/ludothek/board-game-alternate-names", () => ({}));
vi.mock("@/components/feature/admin-bestand/ean-serial-scan-dialog", () => ({
  EanSerialScanDialog: () => null,
}));
vi.mock("@/components/feature/admin-bestand/korrekturen-export-button", () => ({
  KorrekturenExportButton: () => null,
}));
vi.mock("@/lib/ludothek/ean-search", () => ({
  searchEanForBoardGame: vi.fn(),
}));
vi.mock("@/lib/ludothek/board-games-bgg-import", () => ({}));

vi.mock("@/components/widgets/board-game/edit-board-game-title-dialog", () => ({
  EditBoardGameTitleDialog: () => <div>title-dialog</div>,
}));
vi.mock(
  "@/components/widgets/board-game/edit-board-game-exemplar-dialog",
  () => ({
    EditBoardGameExemplarDialog: () => <div>exemplar-dialog</div>,
  }),
);
vi.mock("@/components/widgets/board-game/merge-board-game-dialog", () => ({
  MergeBoardGameDialog: ({
    boardGameTitle,
    otherId,
  }: {
    boardGameTitle: string;
    otherId?: string;
  }) => (
    <div>
      merge-dialog:{boardGameTitle}:{otherId}
    </div>
  ),
}));

beforeAll(() => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});

beforeEach(() => {
  changeEansMock.mockResolvedValue({ success: true, added: [], conflicts: [] });
  saveBggIdMock.mockResolvedValue({ success: true, conflicts: [] });
  updateCopyMock.mockResolvedValue({ success: true });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const COMPLETE = correctionRow({ id: "done", title: "Fertigspiel" });
const NO_EAN = correctionRow({ id: "ean", title: "Azul", eans: [] });
const NO_BGG = correctionRow({
  id: "bgg",
  title: "Carcassonne",
  secondaryTitle: "Die Burg",
  bggId: null,
});
const PRIVATE_ONLY = correctionRow({
  id: "privat",
  title: "Privatspiel",
  bggId: null,
  copies: [],
  privateCopies: [{ id: "p", privateInventoryNumber: 12, versionId: null }],
});
const ROWS = [COMPLETE, NO_EAN, NO_BGG, PRIVATE_ONLY];

const row = (title: string) => screen.getByRole("listitem", { name: title });
const queryRow = (title: string) =>
  screen.queryByRole("listitem", { name: title });

async function openMenu(title: string, item: string) {
  const user = userEvent.setup();
  await user.click(
    within(row(title)).getByRole("button", { name: `Aktionen für ${title}` }),
  );
  await user.click(await screen.findByRole("menuitem", { name: item }));
  return user;
}

describe("TitleCorrectionsView — Liste & Filter (#1010)", () => {
  it("zeigt standardmäßig nur unvollständige Vereinstitel", () => {
    render(<TitleCorrectionsView rows={ROWS} />);

    expect(row("Azul")).toBeInTheDocument();
    expect(row("Carcassonne")).toBeInTheDocument();
    expect(queryRow("Fertigspiel")).not.toBeInTheDocument();
    expect(queryRow("Privatspiel")).not.toBeInTheDocument();
    expect(screen.getByText("2 von 4 Titeln")).toBeInTheDocument();
  });

  it("zeigt private Exemplare, wenn der Filter dazukommt", () => {
    render(<TitleCorrectionsView rows={ROWS} />);

    fireEvent.click(screen.getByRole("button", { name: "Private Exemplare" }));

    expect(within(row("Privatspiel")).getByText("pinv-12")).toBeInTheDocument();
  });

  it("weist ohne Bestandsfilter darauf hin", () => {
    render(<TitleCorrectionsView rows={ROWS} />);

    fireEvent.click(screen.getByRole("button", { name: "Vereinsbestand" }));

    expect(screen.getByText(/Kein Bestandsfilter aktiv/)).toBeInTheDocument();
  });

  it("zählt die gespeicherten EANs", () => {
    render(
      <TitleCorrectionsView
        rows={[
          correctionRow({
            title: "Zwei",
            bggId: null,
            eans: ["4002051694104", "4005556267262"],
          }),
        ]}
      />,
    );

    expect(screen.getByText("2 EANs")).toBeInTheDocument();
  });

  it("sucht auch im Sekundärtitel", () => {
    render(<TitleCorrectionsView rows={ROWS} />);

    fireEvent.change(screen.getByPlaceholderText("Titel suchen …"), {
      target: { value: "burg" },
    });

    expect(row("Carcassonne")).toBeInTheDocument();
    expect(queryRow("Azul")).not.toBeInTheDocument();
  });
});

describe("TitleCorrectionsView — Bearbeiten (#1011)", () => {
  it("behält beim Bearbeiten Titel, die den Filter nicht mehr erfüllen", () => {
    const { rerender } = render(<TitleCorrectionsView rows={ROWS} />);

    fireEvent.click(screen.getByRole("button", { name: "Bearbeiten" }));
    rerender(
      <TitleCorrectionsView
        rows={[COMPLETE, { ...NO_EAN, eans: ["4002051694104"] }, NO_BGG]}
      />,
    );
    expect(row("Azul")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Fertig" }));
    expect(queryRow("Azul")).not.toBeInTheDocument();
  });

  it("speichert die BGG-ID beim Verlassen des Feldes", async () => {
    render(<TitleCorrectionsView rows={[NO_BGG]} />);
    fireEvent.click(screen.getByRole("button", { name: "Bearbeiten" }));

    const input = screen.getByLabelText("BGG-ID");
    fireEvent.change(input, { target: { value: "822" } });
    expect(saveBggIdMock).not.toHaveBeenCalled();
    fireEvent.blur(input);

    await waitFor(() =>
      expect(saveBggIdMock).toHaveBeenCalledWith("bgg", "822"),
    );
  });

  it("bietet bei vergebener EAN Zusammenführen oder Verwerfen an", async () => {
    const party = {
      title: "Azul",
      imageUrl: null,
      copyCount: 1,
      inventoryNumbers: [],
    };
    changeEansMock.mockResolvedValue({
      success: true,
      added: [],
      conflicts: [
        {
          field: "ean",
          value: "4005556267262",
          current: party,
          owner: { ...party, id: "other", title: "Azul (DE)" },
        },
      ],
    });
    render(<TitleCorrectionsView rows={[NO_EAN]} />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Bearbeiten" }));

    const input = screen.getByPlaceholderText(
      "EAN vom Barcode auf der Schachtel",
    );
    await user.type(input, "4005556267262");
    await user.tab();

    expect(changeEansMock).toHaveBeenCalledWith("ean", {
      add: ["4005556267262"],
      remove: [],
    });
    await user.click(
      await screen.findByRole("button", { name: "Zusammenführen" }),
    );
    expect(screen.getByText("merge-dialog:Azul:other")).toBeInTheDocument();
  });

  it("öffnet „Bearbeiten“ aus dem Titelmenü den Titel-Dialog", async () => {
    titleForEditMock.mockResolvedValue({ title: "Azul" });
    render(<TitleCorrectionsView rows={[NO_EAN]} />);

    await openMenu("Azul", "Bearbeiten");

    expect(await screen.findByText("title-dialog")).toBeInTheDocument();
    expect(titleForEditMock).toHaveBeenCalledWith("ean");
    expect(screen.queryByLabelText("BGG-ID")).not.toBeInTheDocument();
  });

  it("öffnet „Bearbeiten“ aus dem Exemplarmenü den Exemplar-Dialog", async () => {
    const user = userEvent.setup();
    const row = correctionRow({
      title: "Azul",
      copies: [correctionCopy({ versionId: null })],
    });
    render(<TitleCorrectionsView rows={[row]} />);

    await user.click(
      screen.getAllByRole("button", { name: /Aktionen für Exemplar/ })[0],
    );
    await user.click(
      await screen.findByRole("menuitem", { name: "Bearbeiten" }),
    );

    expect(screen.getByText("exemplar-dialog")).toBeInTheDocument();
  });

  it("öffnet „Zusammenführen mit …“ aus dem Titelmenü (#893)", async () => {
    render(<TitleCorrectionsView rows={[NO_EAN]} />);

    await openMenu("Azul", "Zusammenführen mit …");

    expect(screen.getByText("merge-dialog:Azul:")).toBeInTheDocument();
  });
});

describe("TitleCorrectionsView — Exemplare (#1012)", () => {
  const WITHOUT_NUMBER = correctionRow({
    title: "Azul",
    copies: [correctionCopy({ inventoryNumber: null, versionId: null })],
  });

  it("vergibt eine Inventarnummer erst nach Rückfrage", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<TitleCorrectionsView rows={[WITHOUT_NUMBER]} />);
    fireEvent.click(screen.getByRole("button", { name: "Bearbeiten" }));
    const input = screen.getByLabelText("Inventarnummer");

    fireEvent.change(input, { target: { value: "41" } });
    fireEvent.blur(input);
    expect(updateCopyMock).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    fireEvent.blur(input);
    await waitFor(() =>
      expect(updateCopyMock).toHaveBeenCalledWith("copy-1", {
        inventoryNumber: 41,
      }),
    );
  });

  it("speichert die gewählte Version", async () => {
    render(<TitleCorrectionsView rows={[WITHOUT_NUMBER]} />);
    fireEvent.click(screen.getByRole("button", { name: "Bearbeiten" }));

    fireEvent.change(screen.getByLabelText("Version"), {
      target: { value: "version-1" },
    });

    await waitFor(() =>
      expect(updateCopyMock).toHaveBeenCalledWith("copy-1", {
        edition: { versionId: "version-1" },
      }),
    );
  });

  it("speichert die Sprachen beim Schließen der Auswahl", async () => {
    const user = userEvent.setup();
    render(<TitleCorrectionsView rows={[WITHOUT_NUMBER]} />);
    await user.click(screen.getByRole("button", { name: "Bearbeiten" }));

    await user.click(
      screen.getByRole("button", { name: "Regelheft-Sprachen" }),
    );
    await user.click(
      await screen.findByRole("menuitemcheckbox", { name: "Englisch" }),
    );
    expect(updateCopyMock).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");

    await waitFor(() =>
      expect(updateCopyMock).toHaveBeenCalledWith("copy-1", {
        ruleBookLanguages: ["DE", "EN"],
      }),
    );
  });

  it("macht private Exemplare nicht bearbeitbar", () => {
    render(<TitleCorrectionsView rows={[PRIVATE_ONLY]} />);
    fireEvent.click(screen.getByRole("button", { name: "Private Exemplare" }));
    fireEvent.click(screen.getByRole("button", { name: "Bearbeiten" }));

    const copies = within(row("Privatspiel"));
    expect(copies.queryByLabelText("Version")).not.toBeInTheDocument();
    expect(
      copies.queryByRole("button", { name: /Aktionen für Exemplar/ }),
    ).not.toBeInTheDocument();
  });
});
