import { describe, expect, it } from "vitest";
import { relativeRedirect } from "./relative-redirect";

describe("relativeRedirect", () => {
  it("setzt einen relativen Location-Header ohne Host", () => {
    const res = relativeRedirect("/login?x=1");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("/login?x=1");
  });

  it("lässt absolute Ziel-URLs unverändert", () => {
    const res = relativeRedirect("https://files.example/a.pdf");
    expect(res.headers.get("location")).toBe("https://files.example/a.pdf");
  });
});
