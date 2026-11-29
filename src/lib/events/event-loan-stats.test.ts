import { describe, expect, it } from "vitest";
import {
  EVENT_LOAN_CORRECTION_THRESHOLD_MS as T,
  averageReturnDurationMs,
  buildScanLog,
  classifyLoanDuration,
  predictReturnAt,
  summarizeEventLoans,
} from "./event-loan-stats";

const MIN = 60_000;
const t0 = new Date("2027-05-10T10:00:00Z");
const at = (minutes: number) => new Date(t0.getTime() + minutes * MIN);

describe("classifyLoanDuration (#722)", () => {
  it("applies the 3-minute rule", () => {
    expect(classifyLoanDuration(T - 1)).toBe("correction");
    expect(classifyLoanDuration(T)).toBe("recording-error");
    expect(classifyLoanDuration(T + 1)).toBe("regular");
  });
});

describe("averageReturnDurationMs (#723)", () => {
  it("has no prediction with 0 or 1 predecessors", () => {
    expect(averageReturnDurationMs([])).toBeNull();
    expect(averageReturnDurationMs([30 * MIN])).toBeNull();
  });

  it("averages two predecessors: 30 + 50 min → 40 min", () => {
    expect(averageReturnDurationMs([30 * MIN, 50 * MIN])).toBe(40 * MIN);
  });

  it("ignores corrections and exactly-3-minute recording errors", () => {
    expect(
      averageReturnDurationMs([30 * MIN, 50 * MIN, 2 * MIN, 3 * MIN]),
    ).toBe(40 * MIN);
    expect(averageReturnDurationMs([30 * MIN, 3 * MIN])).toBeNull();
  });
});

describe("predictReturnAt", () => {
  it("adds the average to the issue time", () => {
    expect(predictReturnAt(t0, 40 * MIN)).toEqual(at(40));
    expect(predictReturnAt(t0, null)).toBeNull();
  });
});

describe("summarizeEventLoans (#724)", () => {
  it("excludes corrections from total, open and distinct titles", () => {
    const loans = [
      { boardGameId: "a", issuedAt: at(0), returnedAt: at(30) },
      { boardGameId: "a", issuedAt: at(40), returnedAt: null },
      { boardGameId: "b", issuedAt: at(0), returnedAt: at(3) },
      { boardGameId: "c", issuedAt: at(0), returnedAt: at(60) },
      { boardGameId: "b", issuedAt: at(5), returnedAt: null },
      { boardGameId: "d", issuedAt: at(0), returnedAt: at(1) },
      { boardGameId: "d", issuedAt: at(10), returnedAt: at(60) },
    ];

    expect(summarizeEventLoans(loans)).toEqual({
      total: 6,
      open: 2,
      distinctTitles: 4,
    });
  });

  it("does not count a lone correction as a loan or a title", () => {
    expect(
      summarizeEventLoans([
        { boardGameId: "x", issuedAt: at(0), returnedAt: at(1) },
      ]),
    ).toEqual({ total: 0, open: 0, distinctTitles: 0 });
  });

  it("counts an exactly-3-minute recording error", () => {
    expect(
      summarizeEventLoans([
        { boardGameId: "x", issuedAt: at(0), returnedAt: at(3) },
      ]).total,
    ).toBe(1);
  });
});

describe("buildScanLog (#723)", () => {
  it("emits two entries per closed loan, newest first, marking corrections", () => {
    const log = buildScanLog([
      {
        id: "l1",
        boardGameId: "a",
        issuedAt: at(0),
        returnedAt: at(30),
        issuedByName: "Lea",
        returnedByName: "Tom",
      },
      {
        id: "l2",
        boardGameId: "b",
        issuedAt: at(10),
        returnedAt: at(11),
        issuedByName: "Lea",
        returnedByName: null,
      },
      {
        id: "l3",
        boardGameId: "c",
        issuedAt: at(20),
        returnedAt: null,
        issuedByName: "Tom",
        returnedByName: null,
      },
    ]);

    expect(log.map((e) => [e.loanId, e.direction])).toEqual([
      ["l1", "in"],
      ["l3", "out"],
      ["l2", "in"],
      ["l2", "out"],
      ["l1", "out"],
    ]);
    expect(
      log.find((e) => e.loanId === "l1" && e.direction === "in"),
    ).toMatchObject({ meepleName: "Tom", correction: false });
    expect(log.filter((e) => e.correction).map((e) => e.loanId)).toEqual([
      "l2",
      "l2",
    ]);
    expect(
      log.find((e) => e.loanId === "l2" && e.direction === "in")?.meepleName,
    ).toBe("Lea");
  });
});
