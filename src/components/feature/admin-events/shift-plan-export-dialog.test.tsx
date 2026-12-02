import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ShiftPlanExportDialog } from "./shift-plan-export-dialog";
import {
  exportShiftPlanCsv,
  exportShiftPlanPdf,
} from "@/components/feature/admin-events/shift-plan-export-actions";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/components/feature/admin-events/shift-plan-export-actions", () => ({
  exportShiftPlanCsv: vi.fn(),
  exportShiftPlanPdf: vi.fn(),
}));
vi.mock("@/lib/events/shift-plan-export-client", () => ({
  downloadShiftPlanCsvFiles: vi.fn(),
  downloadBase64Pdf: vi.fn(),
}));

afterEach(cleanup);

const days = [
  { id: "d1", date: "2026-12-04T00:00:00.000Z", hasShifts: true },
  { id: "d2", date: "2026-12-05T00:00:00.000Z", hasShifts: true },
  { id: "d3", date: "2026-12-06T00:00:00.000Z", hasShifts: false },
];

async function open() {
  render(<ShiftPlanExportDialog eventId="e1" days={days} />);
  await userEvent.click(screen.getByRole("button", { name: "Exportieren" }));
}

describe("ShiftPlanExportDialog (#917)", () => {
  it("preselects all days with shifts and greys out empty days with a hint", async () => {
    await open();

    const boxes = screen.getAllByRole("checkbox");
    expect(boxes[0]).toBeChecked();
    expect(boxes[1]).toBeChecked();
    expect(boxes[2]).toBeDisabled();
    expect(boxes[2]).not.toBeChecked();
    expect(screen.getByText("Keine Schichten")).toBeInTheDocument();
  });

  it("labels the switch by format: CSV vs. PDF", async () => {
    await open();

    expect(screen.getByText("Je Tag eine Datei")).toBeInTheDocument();
    expect(screen.queryByText("Eine Seite pro Tag")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "PDF" }));
    expect(screen.getByText("Eine Seite pro Tag")).toBeInTheDocument();
    expect(screen.queryByText("Je Tag eine Datei")).toBeNull();
  });

  it("blocks the export without a chosen day", async () => {
    await open();
    const boxes = screen.getAllByRole("checkbox");
    await userEvent.click(boxes[0]);
    await userEvent.click(boxes[1]);

    const buttons = screen.getAllByRole("button", { name: "Exportieren" });
    expect(buttons.at(-1)).toBeDisabled();
  });

  it("exports the chosen days as colour PDF with one page per day", async () => {
    vi.mocked(exportShiftPlanPdf).mockResolvedValue({
      success: true,
      filename: "x.pdf",
      base64: "",
    });
    await open();
    await userEvent.click(screen.getByRole("button", { name: "PDF in Farbe" }));
    await userEvent.click(screen.getAllByRole("checkbox")[1]);
    await userEvent.click(screen.getByRole("switch"));
    await userEvent.click(
      screen.getAllByRole("button", { name: "Exportieren" }).at(-1)!,
    );

    expect(exportShiftPlanPdf).toHaveBeenCalledWith("e1", {
      colorful: true,
      dayIds: ["d1"],
      pagePerDay: true,
    });
    expect(exportShiftPlanCsv).not.toHaveBeenCalled();
  });
});
