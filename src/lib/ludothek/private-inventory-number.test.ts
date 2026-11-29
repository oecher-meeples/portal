import { describe, expect, it } from "vitest";
import {
  formatPrivateInventoryNumber,
  parsePrivateInventoryNumber,
} from "./private-inventory-number";

describe("private inventory number (#718)", () => {
  it("formats as pinv-<n>", () => {
    expect(formatPrivateInventoryNumber(12)).toBe("pinv-12");
  });

  it.each(["pinv-12", "pinv12", "PINV 12", " Pinv-12 "])("parses %j", (raw) => {
    expect(parsePrivateInventoryNumber(raw)).toBe(12);
  });

  it.each([
    "",
    "inv-12",
    "pinv-",
    "pinv-0",
    "pinv-x",
    "pinv-99999999999",
    "12",
  ])("rejects %j", (raw) => {
    expect(parsePrivateInventoryNumber(raw)).toBeNull();
  });
});
