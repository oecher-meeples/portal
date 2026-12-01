import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  BESTAND_EXPORT_STORAGE_KEY,
  EXPORT_COLUMNS,
  defaultBestandExportConfig,
} from "@/lib/ludothek/bestand-export-config";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const previewMock = vi.fn();
const exportMock = vi.fn();
const optionsMock = vi.fn();
vi.mock("@/lib/ludothek/bestand-csv", () => ({
  previewBestandExport: (...args: unknown[]) => previewMock(...args),
  exportBestandCsv: (...args: unknown[]) => exportMock(...args),
  listBestandExportLocationOptions: (...args: unknown[]) =>
    optionsMock(...args),
}));

const downloadCsvMock = vi.fn();
vi.mock("@/lib/utils/csv", () => ({
  downloadCsv: (...args: unknown[]) => downloadCsvMock(...args),
}));

const { BestandExportDialog } = await import("./bestand-export-dialog");

const PREVIEW = {
  success: true as const,
  columns: [
    { key: "title", label: "Spielname", type: "text" },
    { key: "value", label: "Wert des Exemplars", type: "number" },
  ],
  rows: [["Catan", "34,99 €"]],
  total: 12,
};

function renderDialog() {
  render(<BestandExportDialog open onOpenChange={vi.fn()} />);
}

beforeEach(() => {
  window.localStorage.clear();
  previewMock.mockReset().mockResolvedValue(PREVIEW);
  optionsMock.mockReset().mockResolvedValue({
    success: true,
    people: [{ id: "m-1", label: "Jana Meier (Würfelfee)" }],
    units: [{ id: "u-1", label: "Regal A (R-A)" }],
  });
  exportMock.mockReset().mockResolvedValue({
    success: true,
    filename: "bestand-export-2026-12-02.csv",
    csv: "a;b",
    count: 12,
  });
  downloadCsvMock.mockReset();
});
afterEach(cleanup);

describe("BestandExportDialog (#905)", () => {
  it("shows the preview with the number of records", async () => {
    renderDialog();

    expect(await screen.findByText("Catan")).toBeInTheDocument();
    expect(screen.getByText("12 Datensätze")).toBeInTheDocument();
    expect(previewMock).toHaveBeenCalledWith(defaultBestandExportConfig());
  });

  it("starts with the nine default columns checked", async () => {
    renderDialog();

    expect(
      await screen.findByText(`9 von ${EXPORT_COLUMNS.length} gewählt`),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Inventarnummer")).toBeChecked();
    expect(screen.getByLabelText("BGG-ID")).not.toBeChecked();
  });

  it("asks the server for another preview when a column is added", async () => {
    renderDialog();
    await screen.findByText("Catan");

    fireEvent.click(screen.getByLabelText("BGG-ID"));

    await waitFor(() => {
      const last = previewMock.mock.calls.at(-1)![0];
      expect(last.columns).toContain("bggId");
    });
  });

  it("filters via a cycle button", async () => {
    renderDialog();
    await screen.findByText("Catan");

    fireEvent.click(screen.getByRole("button", { name: /^EAN: alle/ }));

    await waitFor(() => {
      const last = previewMock.mock.calls.at(-1)![0];
      expect(last.filters.cycles.ean).toBe("mit");
    });
  });

  it("adds a sort by clicking a header", async () => {
    renderDialog();
    await screen.findByText("Catan");

    fireEvent.click(
      screen.getByRole("button", { name: "Wert des Exemplars sortieren" }),
    );

    await waitFor(() => {
      const last = previewMock.mock.calls.at(-1)![0];
      expect(last.sort).toEqual([{ key: "value", dir: "asc" }]);
    });
  });

  it("finds a person or unit through the autocomplete and filters by it", async () => {
    renderDialog();
    await screen.findByText("Catan");

    const user = userEvent.setup();
    await user.type(
      await screen.findByPlaceholderText(
        "Person oder Aufbewahrungseinheit suchen …",
      ),
      "Würfel{Enter}",
    );

    await waitFor(() => {
      const last = previewMock.mock.calls.at(-1)![0];
      expect(last.filters.standort.memberIds).toEqual(["m-1"]);
    });
    expect(
      screen.getByRole("button", {
        name: "Person: Jana Meier (Würfelfee) entfernen",
      }),
    ).toBeInTheDocument();
  });

  it("exports without storing the configuration by default", async () => {
    renderDialog();
    await screen.findByText("Catan");
    expect(
      screen.getByLabelText("Konfiguration auf dem Gerät speichern?"),
    ).not.toBeChecked();

    fireEvent.click(screen.getByRole("button", { name: "Jetzt exportieren" }));

    await waitFor(() => expect(downloadCsvMock).toHaveBeenCalled());
    expect(exportMock).toHaveBeenCalledWith(defaultBestandExportConfig());
    expect(window.localStorage.getItem(BESTAND_EXPORT_STORAGE_KEY)).toBeNull();
  });

  it("stores the configuration when the box is checked", async () => {
    renderDialog();
    await screen.findByText("Catan");
    fireEvent.click(screen.getByLabelText("BGG-ID"));
    fireEvent.click(
      screen.getByLabelText("Konfiguration auf dem Gerät speichern?"),
    );

    fireEvent.click(screen.getByRole("button", { name: "Jetzt exportieren" }));

    await waitFor(() => expect(downloadCsvMock).toHaveBeenCalled());
    const stored = JSON.parse(
      window.localStorage.getItem(BESTAND_EXPORT_STORAGE_KEY)!,
    );
    expect(stored.columns).toContain("bggId");
  });

  it("starts from the stored configuration", async () => {
    window.localStorage.setItem(
      BESTAND_EXPORT_STORAGE_KEY,
      JSON.stringify({ columns: ["title"] }),
    );

    renderDialog();

    expect(
      await screen.findByText(`1 von ${EXPORT_COLUMNS.length} gewählt`),
    ).toBeInTheDocument();
  });

  it("disables the export while no column is selected", async () => {
    renderDialog();
    await screen.findByText("Catan");

    fireEvent.click(screen.getByRole("button", { name: "Keine" }));

    expect(
      screen.getByRole("button", { name: "Jetzt exportieren" }),
    ).toBeDisabled();
    expect(
      screen.getByText(
        "Wähle mindestens eine Spalte, um die Vorschau zu sehen.",
      ),
    ).toBeInTheDocument();
  });
});
