import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";
import { hasLoanHint } from "./loan-hint-types";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { loadLoanHint, loadLoanHints } = await import("./loan-hints");

const CHECKED_AT = new Date("2026-11-01T10:00:00Z");

function copy(
  id: string,
  { traits = [] as string[], checks = [] as unknown[] },
) {
  return {
    id,
    inventoryNumber: 7,
    boardGame: { title: "Catan", traits },
    checks,
  };
}

function givenCopies(...copies: unknown[]) {
  prismaMock.gameCopy.findMany.mockResolvedValue(copies as never);
}

const target = { gameCopyId: "c1" };

beforeEach(() => vi.clearAllMocks());

describe("loadLoanHint (#1037, #1075)", () => {
  it("has nothing to report for a fully checked copy without remark", async () => {
    givenCopies(
      copy("c1", {
        checks: [
          {
            result: "COMPLETE",
            note: null,
            checkedAt: CHECKED_AT,
            fullyChecked: true,
          },
        ],
      }),
    );

    const hint = await loadLoanHint(target);

    expect(hint.title).toBe("Catan");
    expect(hasLoanHint(hint)).toBe(false);
  });

  it("reports the required app with its loan message", async () => {
    givenCopies(copy("c1", { traits: ["DIGITAL_HYBRID"] }));
    prismaMock.boardGameTraitText.findUnique.mockResolvedValue({
      loanMessage: "App vorher laden.",
    } as never);

    const hint = await loadLoanHint(target);

    expect(hint.appRequired).toEqual({ message: "App vorher laden." });
  });

  it("reports the open check reports of the copy", async () => {
    const report = {
      result: "INCOMPLETE",
      note: "1 Würfel fehlt",
      checkedAt: CHECKED_AT,
      fullyChecked: false,
    };
    givenCopies(copy("c1", { checks: [report] }));

    const hint = await loadLoanHint(target);

    expect(hint.reports).toEqual([report]);
    expect(hasLoanHint(hint)).toBe(true);
  });

  it("keeps the requested order for several copies", async () => {
    givenCopies(copy("c2", {}), { ...copy("c1", {}), inventoryNumber: 1 });

    const hints = await loadLoanHints(["c1", "c2"]);

    expect(hints.map((hint) => hint.inventoryNumber)).toEqual([1, 7]);
  });

  it("has only the app hint for a private copy", async () => {
    prismaMock.privateGameCollectionEntry.findUnique.mockResolvedValue({
      boardGame: { title: "Azul", traits: [] },
    } as never);

    expect(await loadLoanHint({ privateEntryId: "e1" })).toEqual({
      title: "Azul",
      inventoryNumber: null,
      appRequired: null,
      reports: [],
    });
  });

  it("rejects an unknown copy", async () => {
    givenCopies();
    await expect(loadLoanHint(target)).rejects.toThrow(
      "Exemplar wurde nicht gefunden.",
    );

    prismaMock.privateGameCollectionEntry.findUnique.mockResolvedValue(null);
    await expect(loadLoanHint({ privateEntryId: "x" })).rejects.toThrow(
      "Exemplar wurde nicht gefunden.",
    );
  });
});
