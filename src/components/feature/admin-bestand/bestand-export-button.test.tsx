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
  BESTAND_EXPORT_STORAGE_KEY,
  defaultBestandExportConfig,
} from "@/lib/ludothek/bestand-export-config";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const exportMock = vi.fn();
vi.mock("@/lib/ludothek/bestand-csv", () => ({
  exportBestandCsv: (...args: unknown[]) => exportMock(...args),
}));

const downloadCsvMock = vi.fn();
vi.mock("@/lib/utils/csv", () => ({
  downloadCsv: (...args: unknown[]) => downloadCsvMock(...args),
}));

vi.mock("@/components/feature/admin-bestand/bestand-export-dialog", () => ({
  BestandExportDialog: ({ open }: { open: boolean }) =>
    open ? <div>erweiterter-dialog</div> : null,
}));

const { BestandExportButton } = await import("./bestand-export-button");

beforeEach(() => {
  window.localStorage.clear();
  downloadCsvMock.mockReset();
  exportMock.mockReset().mockResolvedValue({
    success: true,
    filename: "bestand-export-2026-12-02.csv",
    csv: "a;b",
    count: 3,
  });
});
afterEach(cleanup);

describe("BestandExportButton (#905)", () => {
  it("exports right away with the default configuration", async () => {
    render(<BestandExportButton />);

    fireEvent.click(screen.getByRole("button", { name: "CSV-Export" }));

    await waitFor(() =>
      expect(downloadCsvMock).toHaveBeenCalledWith(
        "bestand-export-2026-12-02.csv",
        "a;b",
      ),
    );
    expect(exportMock).toHaveBeenCalledWith(defaultBestandExportConfig());
  });

  it("uses the configuration stored on this device", async () => {
    window.localStorage.setItem(
      BESTAND_EXPORT_STORAGE_KEY,
      JSON.stringify({ columns: ["title", "bggId"] }),
    );
    render(<BestandExportButton />);

    fireEvent.click(screen.getByRole("button", { name: "CSV-Export" }));

    await waitFor(() => expect(exportMock).toHaveBeenCalled());
    expect(exportMock.mock.calls[0]![0].columns).toEqual(["title", "bggId"]);
  });

  it("shows an error from the server instead of downloading", async () => {
    exportMock.mockResolvedValue({ error: "Keine Berechtigung." });
    render(<BestandExportButton />);

    fireEvent.click(screen.getByRole("button", { name: "CSV-Export" }));

    expect(await screen.findByText("Keine Berechtigung.")).toBeInTheDocument();
    expect(downloadCsvMock).not.toHaveBeenCalled();
  });

  it("opens the extended export from the arrow menu", async () => {
    render(<BestandExportButton />);
    expect(screen.queryByText("erweiterter-dialog")).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Weitere Export-Optionen" }),
    );
    fireEvent.click(await screen.findByText("Erweiterter Export"));

    expect(await screen.findByText("erweiterter-dialog")).toBeInTheDocument();
    expect(downloadCsvMock).not.toHaveBeenCalled();
  });
});
