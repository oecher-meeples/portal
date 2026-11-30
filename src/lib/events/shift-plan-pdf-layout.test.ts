import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { buildExportDays } from "./shift-plan-export";
import { TITLE_HEIGHT, dayLayout } from "./shift-plan-pdf-layout";

const at = (day: number, h: number) => new Date(2026, 11, day, h);
const names = Array.from({ length: 24 }, (_, i) => `Helfer Nummer ${i} (Gast)`);

async function fonts() {
  const pdf = await PDFDocument.create();
  return {
    font: await pdf.embedFont(StandardFonts.Helvetica),
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
  };
}

const listDay = () =>
  buildExportDays(
    [{ id: "d1", date: new Date(2026, 11, 4) }],
    [
      {
        dayId: "d1",
        roleId: "ab",
        roleName: "Aufbau",
        capacity: 0,
        targetStartsAt: at(4, 9),
        targetEndsAt: at(4, 18),
      },
    ],
    names.map((name) => ({
      dayId: "d1",
      roleId: "ab",
      helperId: name,
      name,
      startsAt: at(4, 9),
      endsAt: at(4, 18),
      slotIndex: null,
    })),
  )[0];

const gridDay = () =>
  buildExportDays(
    [{ id: "d1", date: new Date(2026, 11, 4) }],
    [
      {
        dayId: "d1",
        roleId: "k",
        roleName: "Küche",
        capacity: 1,
        targetStartsAt: at(4, 10),
        targetEndsAt: at(4, 12),
      },
    ],
    [],
  )[0];

describe("dayLayout mit Logo (#835)", () => {
  it("wraps list text earlier next to the logo", async () => {
    const f = await fonts();
    const logo = { width: 120, height: 34 };
    const plain = dayLayout(listDay(), f, 780, true, null);
    const withLogo = dayLayout(listDay(), f, 780, true, logo);

    expect(withLogo.entries[0].lines.length).toBeGreaterThan(
      plain.entries[0].lines.length - 1,
    );
    // Die ersten Zeilen neben dem Logo sind schmaler als die Seitenbreite.
    const widestFirst = Math.max(
      ...withLogo.entries[0].lines.slice(0, 2).map((line) => line.length),
    );
    const widestPlain = Math.max(
      ...plain.entries[0].lines.slice(0, 2).map((line) => line.length),
    );
    expect(widestFirst).toBeLessThan(widestPlain);
  });

  it("starts a table below the logo", async () => {
    const f = await fonts();
    const withLogo = dayLayout(gridDay(), f, 780, true, {
      width: 120,
      height: 34,
    });
    expect(withLogo.titleHeight).toBeGreaterThan(TITLE_HEIGHT);
    expect(dayLayout(gridDay(), f, 780, true, null).titleHeight).toBe(
      TITLE_HEIGHT,
    );
  });
});
