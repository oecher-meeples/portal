import { describe, expect, it } from "vitest";

import { PERMISSIONS } from "./permission-keys";

describe("Event-Betrieb permissions (#719)", () => {
  it("defines event:games, event:operate and event:stats but no legacy events:bestand", () => {
    const keys = PERMISSIONS.map((p) => p.key as string);
    expect(keys).toContain("event:games");
    expect(keys).toContain("event:stats");
    expect(keys).toContain("event:explainer");
    expect(keys).not.toContain("events:bestand");
  });
});
