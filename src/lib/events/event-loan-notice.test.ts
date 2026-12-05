import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { loadEventLoanNotice, hasEventLoanWarning } =
  await import("./event-loan-notice");

const CHECKED_AT = new Date("2026-11-01T10:00:00Z");

function mockCopy({
  traits = [] as string[],
  needsCompletenessCheck = false,
  condition = null as string | null,
  checks = [] as unknown[],
} = {}) {
  prismaMock.gameCopy.findUnique.mockResolvedValue({
    boardGame: { title: "Catan", traits },
    needsCompletenessCheck,
    condition,
    checks,
  } as never);
}

const target = { gameCopyId: "c1" };

beforeEach(() => vi.clearAllMocks());

describe("loadEventLoanNotice (#1037)", () => {
  it("has nothing to report for a checked, complete copy", async () => {
    mockCopy({
      checks: [{ result: "COMPLETE", note: null, checkedAt: CHECKED_AT }],
    });

    const notice = await loadEventLoanNotice(target, "issue");

    expect(notice.title).toBe("Catan");
    expect(hasEventLoanWarning(notice)).toBe(false);
  });

  it("reports the required app with its loan message on issue", async () => {
    mockCopy({ traits: ["DIGITAL_HYBRID"] });
    prismaMock.boardGameTraitText.findUnique.mockResolvedValue({
      loanMessage: "App vorher laden.",
    } as never);

    const notice = await loadEventLoanNotice(target, "issue");

    expect(notice.appRequired).toEqual({ message: "App vorher laden." });
  });

  it("omits the app hint on return", async () => {
    mockCopy({ traits: ["DIGITAL_HYBRID"] });

    const notice = await loadEventLoanNotice(target, "return");

    expect(notice.appRequired).toBeNull();
  });

  it("reports the remark of the last check", async () => {
    mockCopy({
      condition: "Unvollständig spielbar: 1 Würfel fehlt",
      checks: [
        {
          result: "INCOMPLETE",
          note: "Unvollständig spielbar: 1 Würfel fehlt",
          checkedAt: CHECKED_AT,
        },
      ],
    });

    const { completeness } = await loadEventLoanNotice(target, "issue");

    expect(completeness).toEqual({
      checkPending: false,
      lastCheck: {
        resultLabel: "Unvollständig spielbar",
        checkedAt: CHECKED_AT,
      },
      remark: "Unvollständig spielbar: 1 Würfel fehlt",
    });
  });

  it("reports a pending check without any earlier check", async () => {
    mockCopy({ needsCompletenessCheck: true });

    const { completeness } = await loadEventLoanNotice(target, "return");

    expect(completeness).toEqual({
      checkPending: true,
      lastCheck: null,
      remark: null,
    });
  });

  it("never mentions a pending check on issue", async () => {
    mockCopy({ needsCompletenessCheck: true });

    const notice = await loadEventLoanNotice(target, "issue");

    expect(hasEventLoanWarning(notice)).toBe(false);
  });

  it("shows only the remark on issue while a check is pending", async () => {
    mockCopy({
      needsCompletenessCheck: true,
      checks: [
        { result: "COMPLETE", note: "Ecke eingerissen", checkedAt: CHECKED_AT },
      ],
    });

    const { completeness } = await loadEventLoanNotice(target, "issue");

    expect(completeness).toEqual({
      checkPending: false,
      lastCheck: { resultLabel: "Vollständig", checkedAt: CHECKED_AT },
      remark: "Ecke eingerissen",
    });
  });

  it("ignores a condition text without a remark of the last check on issue (#1052)", async () => {
    mockCopy({
      condition: "Ecke eingerissen",
      checks: [{ result: "COMPLETE", note: null, checkedAt: CHECKED_AT }],
    });

    const notice = await loadEventLoanNotice(target, "issue");

    expect(hasEventLoanWarning(notice)).toBe(false);
  });

  it("still reports the condition text on return", async () => {
    mockCopy({ condition: "Ecke eingerissen" });

    const { completeness } = await loadEventLoanNotice(target, "return");

    expect(completeness?.remark).toBe("Ecke eingerissen");
  });

  it("has no completeness hint for a private copy", async () => {
    prismaMock.privateGameCollectionEntry.findUnique.mockResolvedValue({
      boardGame: { title: "Azul", traits: [] },
    } as never);

    const notice = await loadEventLoanNotice({ privateEntryId: "e1" }, "issue");

    expect(notice).toEqual({
      title: "Azul",
      appRequired: null,
      completeness: null,
    });
  });

  it("rejects an unknown copy", async () => {
    prismaMock.gameCopy.findUnique.mockResolvedValue(null);

    await expect(loadEventLoanNotice(target, "issue")).rejects.toThrow(
      "Exemplar wurde nicht gefunden.",
    );
  });
});
