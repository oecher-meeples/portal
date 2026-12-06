import { describe, expect, it } from "vitest";
import { openCheckReports, type OpenCheckReport } from "./open-check-reports";

function check(
  note: string | null,
  fullyChecked = false,
  result: OpenCheckReport["result"] = note ? "INCOMPLETE" : "COMPLETE",
): OpenCheckReport {
  return { checkedAt: new Date(), result, note, fullyChecked };
}

const notes = (checks: OpenCheckReport[]) =>
  openCheckReports(checks).map((report) => report.note);

describe("openCheckReports (#1075)", () => {
  it("reports everything since the last full check, including its remark", () => {
    expect(
      notes([
        check("neu"),
        check("Zusammenfassung", true),
        check("alt"),
        check("älter", true),
      ]),
    ).toEqual(["neu", "Zusammenfassung"]);
  });

  it("drops older reports after a full check without remark", () => {
    expect(notes([check(null, true), check("alt")])).toEqual([]);
  });

  it("reports everything while there was never a full check", () => {
    expect(notes([check("b"), check("a")])).toEqual(["b", "a"]);
  });

  it("keeps a defect without note and skips a plain confirmation", () => {
    expect(
      openCheckReports([check(null), check(null, false, "DAMAGED")]),
    ).toHaveLength(1);
  });
});
