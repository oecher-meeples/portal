import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { getActiveLoginLocks } = await import("./rate-limit-alerts");

const NOW = new Date("2026-12-01T12:00:00Z");

beforeEach(() => {
  prismaMock.rateLimitAttempt.findMany.mockResolvedValue([]);
  prismaMock.authUser.findMany.mockResolvedValue([]);
  prismaMock.member.findMany.mockResolvedValue([]);
});

describe("getActiveLoginLocks (#858)", () => {
  it("asks only for login locks at the cap that still apply", async () => {
    await getActiveLoginLocks(NOW);

    expect(prismaMock.rateLimitAttempt.findMany).toHaveBeenCalledWith({
      where: {
        key: { startsWith: "login:email:" },
        currentCooldownSecs: 28800,
        lastFailedAt: { gt: new Date("2026-12-01T04:00:00Z") },
      },
      select: { key: true, failCount: true, manuallyLockedAt: true },
    });
  });

  it("names the account and carries no IP", async () => {
    prismaMock.rateLimitAttempt.findMany.mockResolvedValue([
      {
        key: "login:email:ben@x.de",
        failCount: 17,
        manuallyLockedAt: null,
      },
    ] as never);
    prismaMock.authUser.findMany.mockResolvedValue([
      { id: "u1", name: "Ben", email: "ben@x.de" },
    ] as never);

    expect(await getActiveLoginLocks(NOW)).toEqual([
      {
        email: "ben@x.de",
        name: "Ben",
        failCount: 17,
        hasAccount: true,
        isManuallyLocked: false,
      },
    ]);
  });

  it("falls back to the e-mail without a matching account", async () => {
    prismaMock.rateLimitAttempt.findMany.mockResolvedValue([
      { key: "login:email:evil@x.de", failCount: 30, manuallyLockedAt: null },
    ] as never);

    const [lock] = await getActiveLoginLocks(NOW);

    expect(lock).toMatchObject({ name: "evil@x.de", hasAccount: false });
  });
});
