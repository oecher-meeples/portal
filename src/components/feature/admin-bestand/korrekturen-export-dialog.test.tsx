import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  KORREKTUREN_EXPORT_STORAGE_KEY,
  defaultKorrekturenExportConfig,
} from "@/lib/ludothek/korrekturen-export-config";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const previewMock = vi.fn();
const exportMock = vi.fn();
vi.mock("@/lib/ludothek/korrekturen-export", () => ({
  previewKorrekturenExport: (...args: unknown[]) => previewMock(...args),
  exportKorrekturenCsv: (...args: unknown[]) => exportMock(...args),
}));
vi.mock("@/lib/ludothek/bestand-csv", () => ({
  listBestandExportLocationOptions: vi
    .fn()
    .mockResolvedValue({ success: true, people: [], units: [] }),
}));

const downloadCsvMock = vi.fn();
vi.mock("@/lib/utils/csv", () => ({
  downloadCsv: (...args: unknown[]) => downloadCsvMock(...args),
}));

const { KorrekturenExportButton } = await import("./korrekturen-export-button");

const PREVIEW = {
  success: true as const,
  columns: [{ key: "title", label: "Spielname", type: "text" }],
  rows: [["Catan"]],
  total: 12,
  titleCount: 9,
  counts: {
    bggId: 1,
    ean: 42,
    inventoryNumber: 0,
    version: 3,
    language: 4,
    location: 5,
    value: 6,
    acquiredOn: 7,
    neverChecked: 8,
  },
};

const lastPreview = () => previewMock.mock.calls.at(-1)![0];

async function openDialog() {
  render(<KorrekturenExportButton />);
  fireEvent.click(
    screen.getByRole("button", { name: "Weitere Export-Optionen" }),
  );
  fireEvent.click(await screen.findByText("Erweiterter Export"));
  await screen.findByText("Catan");
}

beforeEach(() => {
  window.localStorage.clear();
  previewMock.mockReset().mockResolvedValue(PREVIEW);
  exportMock.mockReset().mockResolvedValue({
    success: true,
    filename: "korrekturen-export-2026-12-04.csv",
    csv: "a;b",
    count: 12,
  });
  downloadCsvMock.mockReset();
});
afterEach(cleanup);

describe("Korrekturen-Export (#1025)", () => {
  it("exports directly with the default configuration, without a preview", async () => {
    render(<KorrekturenExportButton />);

    fireEvent.click(screen.getByRole("button", { name: "CSV-Export" }));

    await waitFor(() => expect(downloadCsvMock).toHaveBeenCalled());
    expect(exportMock).toHaveBeenCalledWith(defaultKorrekturenExportConfig());
    expect(previewMock).not.toHaveBeenCalled();
  });

  it("shows the counts at the gaps and the number of copies and titles", async () => {
    await openDialog();

    expect(screen.getByRole("button", { name: "EAN (42)" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "Wert (6)" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    expect(screen.getByText("12 Exemplare")).toBeInTheDocument();
    expect(screen.getByText(/exportiert \(9 Titel\)/)).toBeInTheDocument();
  });

  it("adds the column of an enabled gap", async () => {
    await openDialog();

    fireEvent.click(screen.getByRole("button", { name: "Wert (6)" }));

    await waitFor(() => expect(lastPreview().criteria).toContain("value"));
    expect(lastPreview().columns.at(-1)).toBe("value");
  });

  it("changes the sort field", async () => {
    await openDialog();

    fireEvent.change(screen.getByLabelText("Sortieren nach"), {
      target: { value: "responsible" },
    });

    await waitFor(() => expect(lastPreview().sortBy).toBe("responsible"));
  });

  it("locks the export without a gap", async () => {
    await openDialog();

    fireEvent.click(screen.getAllByRole("button", { name: "Keine" })[0]!);

    expect(
      screen.getByRole("button", { name: "Jetzt exportieren" }),
    ).toBeDisabled();
    expect(
      screen.getByText("Wähle mindestens eine Lücke, um zu exportieren."),
    ).toBeInTheDocument();
  });

  it("stores the configuration only when the box is checked", async () => {
    await openDialog();
    fireEvent.click(
      screen.getByLabelText("Konfiguration auf dem Gerät speichern?"),
    );

    fireEvent.click(screen.getByRole("button", { name: "Jetzt exportieren" }));

    await waitFor(() => expect(downloadCsvMock).toHaveBeenCalled());
    expect(
      window.localStorage.getItem(KORREKTUREN_EXPORT_STORAGE_KEY),
    ).not.toBeNull();
  });
});
