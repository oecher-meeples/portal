import { describe, expect, it } from "vitest";
import {
  bestandExportWhere,
  gameCopyAdminWhere,
} from "./admin-bestand-filters";
import { defaultBestandExportConfig } from "./bestand-export-config";

describe("gameCopyAdminWhere", () => {
  it("excludes deinventarised games by default", () => {
    expect(gameCopyAdminWhere()).toEqual({
      AND: [{ status: { not: "DEINVENTARISED" } }],
    });
  });

  it("includes deinventarised games when explicitly requested", () => {
    expect(gameCopyAdminWhere({ showDeinventarised: true })).toEqual({});
  });

  it("combines the deinventarised exclusion with the ungeprüft filter", () => {
    expect(gameCopyAdminWhere({ filter: "ungeprueft" })).toEqual({
      AND: [
        { status: { not: "DEINVENTARISED" } },
        { needsCompletenessCheck: true },
      ],
    });
  });

  it("filters for a maintenance defect", () => {
    expect(gameCopyAdminWhere({ filter: "mangel" })).toEqual({
      AND: [{ status: { not: "DEINVENTARISED" } }, { status: "MAINTENANCE" }],
    });
  });

  it("filters for games in Unsortiert", () => {
    expect(gameCopyAdminWhere({ filter: "nicht-erfasst" })).toEqual({
      AND: [
        { status: { not: "DEINVENTARISED" } },
        {
          holdings: {
            some: { endedAt: null, unit: { code: "OM-BOX-0000" } },
          },
        },
      ],
    });
  });

  it("applies only the requested filter when deinventarised games are shown too", () => {
    expect(
      gameCopyAdminWhere({ showDeinventarised: true, filter: "mangel" }),
    ).toEqual({ AND: [{ status: "MAINTENANCE" }] });
  });
});

describe("bestandExportWhere (#905)", () => {
  const NOW = new Date("2026-12-02T12:00:00Z");
  const filters = () => defaultBestandExportConfig().filters;

  it("only restricts the status by default", () => {
    expect(bestandExportWhere(filters(), NOW)).toEqual({
      AND: [{ status: { in: ["ACTIVE", "MAINTENANCE"] } }],
    });
  });

  it("restricts nothing when no filter is set", () => {
    expect(bestandExportWhere({ ...filters(), status: [] }, NOW)).toEqual({});
  });

  it("maps the cycle filters onto the database", () => {
    const where = bestandExportWhere(
      {
        ...filters(),
        status: [],
        cycles: {
          pruefung: "ungeprueft",
          letztePruefung: "alle",
          ean: "ohne",
          bggId: "mit",
          wert: "ohne",
          art: "erweiterung",
        },
      },
      NOW,
    );

    expect(where).toEqual({
      AND: [
        { needsCompletenessCheck: true },
        { boardGame: { eans: { none: {} } } },
        { boardGame: { bggId: { not: null } } },
        { valueCents: null },
        { boardGame: { kind: "BOARDGAME_EXPANSION" } },
      ],
    });
  });

  it("treats 'geprüft' as the opposite of 'ungeprüft'", () => {
    const where = bestandExportWhere(
      {
        ...filters(),
        status: [],
        cycles: { ...filters().cycles, pruefung: "geprueft" },
      },
      NOW,
    );

    expect(where).toEqual({ AND: [{ needsCompletenessCheck: false }] });
  });

  it.each([
    ["aelter3", "2026-09-02"],
    ["aelter6", "2026-06-02"],
    ["aelter12", "2025-12-02"],
  ])("'%s' also includes never checked copies", (state, cutoff) => {
    const where = bestandExportWhere(
      {
        ...filters(),
        status: [],
        cycles: { ...filters().cycles, letztePruefung: state },
      },
      NOW,
    );

    const [{ OR }] = (where as { AND: { OR: unknown[] }[] }).AND;
    expect(OR[0]).toEqual({ lastCheckedAt: null });
    const lt = (OR[1] as { lastCheckedAt: { lt: Date } }).lastCheckedAt.lt;
    expect(lt.toISOString().slice(0, 10)).toBe(cutoff);
  });
});
