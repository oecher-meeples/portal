import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { buildExportDays } from "./shift-plan-export";
import { renderShiftPlanPdf } from "./shift-plan-pdf";

function days(count: number) {
  const eventDays = Array.from({ length: count }, (_, i) => ({
    id: `d${i}`,
    date: new Date(2026, 11, 4 + i),
  }));
  const shifts = eventDays.map((d) => ({
    dayId: d.id,
    roleId: "kueche",
    roleName: "Küche",
    capacity: 2,
    targetStartsAt: new Date(2026, 11, 4 + eventDays.indexOf(d), 10),
    targetEndsAt: new Date(2026, 11, 4 + eventDays.indexOf(d), 18),
  }));
  const bookings = eventDays.map((d, i) => ({
    dayId: d.id,
    roleId: "kueche",
    helperId: "m1",
    name: "Zoë Müller – 日本",
    startsAt: new Date(2026, 11, 4 + i, 10),
    endsAt: new Date(2026, 11, 4 + i, 14),
    slotIndex: null,
  }));
  return buildExportDays(eventDays, shifts, bookings);
}

async function load(bytes: Uint8Array) {
  return PDFDocument.load(bytes);
}

describe("renderShiftPlanPdf", () => {
  it("puts a few days on one landscape page", async () => {
    const pdf = await load(await renderShiftPlanPdf(days(2)));
    expect(pdf.getPageCount()).toBe(1);
    const { width, height } = pdf.getPage(0).getSize();
    expect(width).toBeGreaterThan(height);
  });

  it("keeps the whole plan on a single page, however many days", async () => {
    const pdf = await load(await renderShiftPlanPdf(days(12)));
    expect(pdf.getPageCount()).toBe(1);
  });

  it("renders the colorful variant with letterhead bars and pictures on one page (#825)", async () => {
    const photo = await readFile("public/icons/meeple-black-150x150.png");
    const plain = await renderShiftPlanPdf(days(1));
    const bytes = await renderShiftPlanPdf(days(1), {
      colorful: { pictures: new Map([["m1", photo]]) },
    });
    expect((await load(bytes)).getPageCount()).toBe(1);
    expect(bytes.length).toBeGreaterThan(plain.length);
  });

  it("reserves the top-right corner for the logo and stays on one page (#835)", async () => {
    const logo = await readFile("public/icons/meeple-black-150x150.png");
    const bytes = await renderShiftPlanPdf(days(3), { logoPng: logo });
    expect((await load(bytes)).getPageCount()).toBe(1);
    expect(bytes.length).toBeGreaterThan(
      (await renderShiftPlanPdf(days(3))).length,
    );
  });

  it("puts every chosen day on its own page with pagePerDay (#917)", async () => {
    const together = await renderShiftPlanPdf(days(3));
    const split = await renderShiftPlanPdf(days(3), { pagePerDay: true });

    expect((await load(together)).getPageCount()).toBe(1);
    expect((await load(split)).getPageCount()).toBe(3);
  });

  it("embeds the meeple icon when given", async () => {
    const icon = await readFile("public/icons/meeple-black-150x150.png");
    const bytes = await renderShiftPlanPdf(days(1), { meepleIconPng: icon });
    expect(bytes.length).toBeGreaterThan(
      (await renderShiftPlanPdf(days(1))).length,
    );
  });
});
