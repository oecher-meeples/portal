import { describe, expect, it } from "vitest";
import QRCode from "qrcode";
import { PDFDocument } from "pdf-lib";
import { buildUnitLabelPdf, layoutLabelGrid } from "./unit-label-pdf";

describe("layoutLabelGrid (#1101, #1118)", () => {
  it("puts three labels in a row", () => {
    const labels = layoutLabelGrid([{ count: 4 }]).filter(
      (item) => item.kind === "label",
    );
    expect(labels.map((item) => item.y)).toEqual([
      labels[0].y,
      labels[0].y,
      labels[0].y,
      labels[3].y,
    ]);
    expect(labels[3].y).toBeLessThan(labels[0].y);
  });

  it("starts every section on a new row under its heading", () => {
    const items = layoutLabelGrid([
      { heading: "Regal A", count: 1 },
      { heading: "Regal B", count: 2 },
    ]);
    expect(items.map((item) => item.kind)).toEqual([
      "heading",
      "label",
      "heading",
      "label",
      "label",
    ]);
    const [, first, secondHeading] = items;
    expect(secondHeading.y).toBeLessThan(first.y);
  });

  it("continues on the next page when a page is full", () => {
    const items = layoutLabelGrid([{ count: 60 }]);
    expect(Math.max(...items.map((item) => item.page))).toBeGreaterThan(0);
  });
});

describe("buildUnitLabelPdf (#1101)", () => {
  it("builds a readable PDF, also with characters outside WinAnsi", async () => {
    const qrPng = new Uint8Array(await QRCode.toBuffer("e-0001"));
    const bytes = await buildUnitLabelPdf([
      {
        heading: "Keller → Regal",
        labels: [{ qrPng, title: "Fach 1 ✓", subtitle: "OM-E-0001" }],
      },
    ]);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBe(1);
  });
});
