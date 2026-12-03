import { describe, expect, it } from "vitest";
import { summarisePrivateCollection } from "./private-collection-summary";

describe("summarisePrivateCollection", () => {
  it("counts imported games and the for-trade ones among them", () => {
    expect(
      summarisePrivateCollection([
        { forTrade: false },
        { forTrade: true },
        { forTrade: true },
      ]),
    ).toEqual({ importedCount: 3, forTradeCount: 2 });
  });
});
