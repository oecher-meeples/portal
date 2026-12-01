import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const guardMock = vi.fn();
vi.mock("@/lib/auth/action-guards", () => ({
  requireActionPermission: (key: string) => guardMock(key),
}));
const resetMailMock = vi.fn();
vi.mock("@/lib/auth/server", () => ({
  auth: { api: { requestPasswordReset: (a: unknown) => resetMailMock(a) } },
}));
const userMock = vi.fn();
vi.mock("@/lib/utils/prisma", () => ({
  prisma: { authUser: { findFirst: () => userMock() } },
}));
vi.mock("@/lib/utils/request-origin", () => ({
  getRequestOrigin: async () => "https://portal.test",
}));
const resetMock = vi.fn();
const statusMock = vi.fn();
vi.mock("@/lib/utils/rate-limit", () => ({
  LOGIN_BACKOFF_CAP_SECONDS: 28800,
  adminResetLoginBackoff: (key: string) => resetMock(key),
  getLoginBackoffStatus: () => statusMock(),
}));

const { releaseLoginLock, sendLockPasswordReset } =
  await import("./login-lock-actions");

beforeEach(() => {
  vi.clearAllMocks();
  guardMock.mockResolvedValue({ user: { email: "admin@x.de" } });
  statusMock.mockResolvedValue({ manuallyLockedAt: null });
  userMock.mockResolvedValue({ email: "ben@x.de" });
});

describe("releaseLoginLock (#858)", () => {
  it("requires members:manage and lifts the lock", async () => {
    expect(await releaseLoginLock("ben@x.de")).toEqual({ success: true });
    expect(guardMock).toHaveBeenCalledWith("members:manage");
    expect(resetMock).toHaveBeenCalledWith("login:email:ben@x.de");
  });

  it("never releases the own lock", async () => {
    const result = await releaseLoginLock("Admin@X.de");

    expect(result).toHaveProperty("error");
    expect(resetMock).not.toHaveBeenCalled();
  });

  it("keeps a manual lock unless that is confirmed separately", async () => {
    statusMock.mockResolvedValue({ manuallyLockedAt: new Date() });

    expect(await releaseLoginLock("ben@x.de")).toHaveProperty("error");
    expect(resetMock).not.toHaveBeenCalled();

    await releaseLoginLock("ben@x.de", { liftManualLock: true });
    expect(resetMock).toHaveBeenCalledTimes(1);
  });
});

describe("sendLockPasswordReset", () => {
  it("sends the reset mail with the redirect target", async () => {
    expect(await sendLockPasswordReset("ben@x.de")).toEqual({ success: true });
    expect(resetMailMock).toHaveBeenCalledWith({
      body: {
        email: "ben@x.de",
        redirectTo: "https://portal.test/passwort-vergessen/einloesen",
      },
    });
  });

  it.each([
    ["there is no account", () => userMock.mockResolvedValue(null)],
    ["sending fails", () => resetMailMock.mockRejectedValue(new Error("x"))],
  ])("reports an error when %s", async (_name, arrange) => {
    arrange();

    expect(await sendLockPasswordReset("ben@x.de")).toHaveProperty("error");
  });
});
