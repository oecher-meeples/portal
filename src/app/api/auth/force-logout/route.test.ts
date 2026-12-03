import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const signOutMock = vi.fn();
vi.mock("@/lib/auth/server", () => ({
  auth: { api: { signOut: (...a: unknown[]) => signOutMock(...a) } },
}));

const { GET } = await import("./route");

describe("GET /api/auth/force-logout (#772)", () => {
  it("leitet relativ weiter, auch wenn request.url die Bind-Adresse 0.0.0.0 trägt", async () => {
    signOutMock.mockResolvedValue({
      headers: new Headers([["set-cookie", "session=; Max-Age=0"]]),
    });
    const request = new NextRequest(
      "http://0.0.0.0:3000/api/auth/force-logout?next=/admin",
    );

    const response = await GET(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("/admin");
    expect(response.headers.getSetCookie()).toContain("session=; Max-Age=0");
  });

  it("fällt bei fremdem next-Ziel auf einen internen Pfad zurück", async () => {
    signOutMock.mockResolvedValue({ headers: new Headers() });
    const request = new NextRequest(
      "http://0.0.0.0:3000/api/auth/force-logout?next=https://evil.example",
    );

    const response = await GET(request);

    expect(response.headers.get("location")).toMatch(/^\//);
  });
});
