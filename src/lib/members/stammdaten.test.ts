import { beforeEach, describe, expect, it, vi } from "vitest";
import { PendingChangeKind } from "@prisma/client";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const {
  listOpenStammdatenChanges,
  formatStammdatenDiffSummary,
  toStammdatenPanelRow,
} = await import("./stammdaten");

beforeEach(() => {
  prismaMock.pendingChange.findMany.mockResolvedValue([]);
});

describe("listOpenStammdatenChanges (#380)", () => {
  it("filters to MEMBER_STAMMDATEN, undecided, for the given member", async () => {
    await listOpenStammdatenChanges("member-1");

    expect(prismaMock.pendingChange.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          memberId: "member-1",
          kind: PendingChangeKind.MEMBER_STAMMDATEN,
          approvedAt: null,
          rejectedAt: null,
        },
      }),
    );
  });
});

describe("formatStammdatenDiffSummary (#380)", () => {
  it("joins every changed field into one readable summary", () => {
    const fieldsJson = JSON.stringify({
      firstName: { old: "Alt", new: "Neu" },
      phone: { old: null, new: "0123" },
    });

    expect(formatStammdatenDiffSummary(fieldsJson)).toBe(
      "Vorname: Neu, Telefon: 0123",
    );
  });

  it("formats a birthDate field as a German date", () => {
    const fieldsJson = JSON.stringify({
      birthDate: { old: null, new: new Date("2015-05-01") },
    });

    expect(formatStammdatenDiffSummary(fieldsJson)).toBe(
      "Geburtsdatum: 1.5.2015",
    );
  });

  it("falls back to an em dash for an empty diff", () => {
    expect(formatStammdatenDiffSummary(null)).toBe("—");
  });

  it("resolves a tshirtSizeId field to its label (#388)", () => {
    const fieldsJson = JSON.stringify({
      tshirtSizeId: { old: null, new: "size-s" },
    });

    expect(formatStammdatenDiffSummary(fieldsJson, { "size-s": "S" })).toBe(
      "T-Shirt-Größe: S",
    );
  });

  it("falls back to the raw id when the tshirtSizeId lookup misses (#388)", () => {
    const fieldsJson = JSON.stringify({
      tshirtSizeId: { old: null, new: "size-deleted" },
    });

    expect(formatStammdatenDiffSummary(fieldsJson, {})).toBe(
      "T-Shirt-Größe: size-deleted",
    );
  });
});

describe("toStammdatenPanelRow (#590)", () => {
  it("maps an open Stammdaten request to a panel entry with diff summary and profile slug", () => {
    const row = toStammdatenPanelRow(
      {
        id: "pc-1",
        fieldsJson: JSON.stringify({ city: { old: "Aachen", new: "Köln" } }),
        requestedAt: new Date("2026-08-01T10:00:00Z"),
        member: {
          slug: "erika-muster",
          memberNumber: 7,
          firstName: "Erika",
          lastName: "Muster",
          email: null,
          meeple: null,
        },
      },
      {},
    );

    expect(row).toEqual({
      id: "pc-1",
      memberDisplayName: "Erika Muster",
      memberNumber: 7,
      memberSlug: "erika-muster",
      displayValue: expect.stringContaining("Köln"),
      requestedAt: "2026-08-01T10:00:00.000Z",
      confirmed: true,
    });
  });
});
