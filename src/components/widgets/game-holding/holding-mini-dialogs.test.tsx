import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";

vi.mock(
  "@/lib/ludothek/loan-hint-actions",
  () => import("@/lib/__mocks__/loan-hint-actions"),
);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

const scanReceiveGameMock = vi.fn().mockResolvedValue({ success: true });
const scanGiveToMeepleMock = vi.fn().mockResolvedValue({ success: true });
const scanTransferGameMock = vi.fn().mockResolvedValue({ success: true });
const scanListMeeplesMock = vi.fn().mockResolvedValue([
  { id: "meeple-1", displayName: "Lea Demo" },
  { id: "meeple-2", displayName: "Max Demo" },
]);
const scanListUnitsMock = vi.fn().mockResolvedValue([
  { id: "unit-1", code: "OM-BOX-0001", label: "Karton 1", acceptsGames: true },
  { id: "unit-2", code: "OM-SHELF-0002", label: "Regal 2", acceptsGames: true },
]);

vi.mock("@/lib/ludothek/holding-actions", () => ({
  scanGiveToMeeple: (...args: unknown[]) => scanGiveToMeepleMock(...args),
  scanListMeeples: () => scanListMeeplesMock(),
  scanListUnits: () => scanListUnitsMock(),
}));

vi.mock("@/lib/ludothek/scanner-actions", () => ({
  scanReceiveGame: (...args: unknown[]) => scanReceiveGameMock(...args),
  scanTransferGame: (...args: unknown[]) => scanTransferGameMock(...args),
}));

// Combobox als natives Select: hält die Auswahl-Tests schlicht, das echte
// Verhalten (Enter übernimmt den ersten Treffer) prüft id-combobox.test.tsx.
vi.mock("@/components/ui/id-combobox", () => ({
  IdCombobox: (props: {
    options: { id: string; label: string }[];
    value: string | null;
    onValueChange: (id: string | null) => void;
  }) => (
    <select
      value={props.value ?? ""}
      onChange={(event) => props.onValueChange(event.target.value || null)}
    >
      <option value="">—</option>
      {props.options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));

let nextScannedText = "";
vi.mock("@/components/ui/scan-search-dialog", () => ({
  ScanSearchDialog: ({ onScanned }: { onScanned: (text: string) => void }) => (
    <button type="button" onClick={() => onScanned(nextScannedText)}>
      simulate-scan
    </button>
  ),
}));

const {
  BorrowGameDialog,
  ReceiveGameDialog,
  GiveToMeepleDialog,
  UnitTargetDialog,
} = await import("./holding-mini-dialogs");

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("BorrowGameDialog", () => {
  it("books the loan on submit", async () => {
    render(<BorrowGameDialog gameCopyId="copy-1" />);

    fireEvent.click(screen.getByRole("button", { name: "Ausleihen" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Ausleihen" }));

    await vi.waitFor(() =>
      expect(scanReceiveGameMock).toHaveBeenCalledWith("copy-1", "loan"),
    );
  });
});

const choose = (dialog: HTMLElement, option: RegExp) =>
  fireEvent.click(within(dialog).getByRole("radio", { name: option }));

describe("ReceiveGameDialog (#852)", () => {
  async function open() {
    render(<ReceiveGameDialog gameCopyId="copy-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Erhalten" }));
    return screen.findByRole("dialog");
  }

  it("preselects nothing and cannot be submitted without a choice", async () => {
    const dialog = await open();

    for (const radio of within(dialog).getAllByRole("radio")) {
      expect(radio).not.toBeChecked();
    }
    expect(
      within(dialog).getByRole("button", { name: "Erhalten" }),
    ).toBeDisabled();
  });

  it.each([
    [/Zum Ausleihen/, "loan"],
    [/Zur Weitergabe/, "pass"],
  ])("books %s", async (option, mode) => {
    const dialog = await open();

    choose(dialog, option);
    fireEvent.click(within(dialog).getByRole("button", { name: "Erhalten" }));

    await vi.waitFor(() =>
      expect(scanReceiveGameMock).toHaveBeenCalledWith("copy-1", mode),
    );
  });
});

describe("GiveToMeepleDialog", () => {
  it("submits the manually selected meeple", async () => {
    render(<GiveToMeepleDialog gameCopyId="copy-1" />);

    fireEvent.click(screen.getByRole("button", { name: "Weitergeben" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByRole("combobox"), {
      target: { value: "meeple-2" },
    });
    choose(dialog, /Zum Ausleihen/);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Weitergeben" }),
    );

    await vi.waitFor(() =>
      expect(scanGiveToMeepleMock).toHaveBeenCalledWith(
        "copy-1",
        "meeple-2",
        "loan",
        false,
      ),
    );
  });

  it("resolves a simulated scan against the meeple list and submits the match", async () => {
    nextScannedText = "Max Demo";
    render(<GiveToMeepleDialog gameCopyId="copy-1" />);

    fireEvent.click(screen.getByRole("button", { name: "Weitergeben" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("combobox");
    fireEvent.click(within(dialog).getByText("simulate-scan"));
    choose(dialog, /Zum Ausleihen/);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Weitergeben" }),
    );

    await vi.waitFor(() =>
      expect(scanGiveToMeepleMock).toHaveBeenCalledWith(
        "copy-1",
        "meeple-2",
        "loan",
        false,
      ),
    );
  });

  // #465: der persönliche QR-Code matcht per Id.
  it("resolves a scanned personal QR code by id and marks it as via-QR", async () => {
    nextScannedText = "OM-MEEPLE-meeple-2";
    render(<GiveToMeepleDialog gameCopyId="copy-1" />);

    fireEvent.click(screen.getByRole("button", { name: "Weitergeben" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("combobox");
    fireEvent.click(within(dialog).getByText("simulate-scan"));
    choose(dialog, /Zum Ausleihen/);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Weitergeben" }),
    );

    await vi.waitFor(() =>
      expect(scanGiveToMeepleMock).toHaveBeenCalledWith(
        "copy-1",
        "meeple-2",
        "loan",
        true,
      ),
    );
  });
});

describe("UnitTargetDialog", () => {
  it("submits the manually selected unit", async () => {
    render(<UnitTargetDialog gameCopyId="copy-1" action="relocate" />);

    fireEvent.click(screen.getByRole("button", { name: "Umlagern" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByRole("combobox"), {
      target: { value: "unit-2" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Umlagern" }));

    expect(scanTransferGameMock).toHaveBeenCalledWith("copy-1", {
      kind: "unit",
      unitId: "unit-2",
    });
  });

  it("resolves a simulated scan against the unit code and submits the match", async () => {
    nextScannedText = "OM-BOX-0001";
    render(<UnitTargetDialog gameCopyId="copy-1" action="relocate" />);

    fireEvent.click(screen.getByRole("button", { name: "Umlagern" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("combobox");
    fireEvent.click(within(dialog).getByText("simulate-scan"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Umlagern" }));

    expect(scanTransferGameMock).toHaveBeenCalledWith("copy-1", {
      kind: "unit",
      unitId: "unit-1",
    });
  });
});

describe("Exemplar im Dialogtitel (#849)", () => {
  it("names the copy the action is about", async () => {
    render(<BorrowGameDialog gameCopyId="copy-1" copyLabel="inv-200" />);

    fireEvent.click(screen.getByRole("button", { name: "Ausleihen" }));

    expect(
      await screen.findByText("Spiel ausleihen · inv-200"),
    ).toBeInTheDocument();
  });
});
