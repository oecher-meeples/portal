import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchBggExpansions } from "./client";

const XML = `<items><item type="boardgame" id="1">
  <link type="boardgameexpansion" id="11" value="Coast"/>
  <link type="boardgameexpansion" id="99" value="Basisspiel" inbound="true"/>
  <link type="boardgamemechanic" id="5" value="Drafting"/>
</item></items>`;

beforeEach(() => {
  vi.stubEnv("BGG_BEARER_TOKEN", "token");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, text: async () => XML }),
  );
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("fetchBggExpansions (#1068)", () => {
  it("lists the expansions, without inbound links", async () => {
    expect(await fetchBggExpansions(1)).toEqual([{ bggId: 11, name: "Coast" }]);
  });
});
