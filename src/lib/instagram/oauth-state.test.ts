import { afterEach, describe, expect, it, vi } from "vitest";
import { buildStateCookie, verifyState } from "./oauth-state";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("oauth-state", () => {
  it("accepts its own cookie for the same user only", () => {
    vi.stubEnv("BETTER_AUTH_SECRET", "test-secret");
    const cookie = buildStateCookie("user-1", "nonce");

    expect(verifyState(cookie, "nonce", "user-1")).toBe(true);
    expect(verifyState(cookie, "nonce", "user-2")).toBe(false);
  });

  it("refuses to sign without BETTER_AUTH_SECRET", () => {
    vi.stubEnv("BETTER_AUTH_SECRET", "");

    expect(() => buildStateCookie("user-1", "nonce")).toThrow(
      "BETTER_AUTH_SECRET",
    );
  });
});
