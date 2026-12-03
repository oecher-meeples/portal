import { beforeEach, describe, expect, it, vi } from "vitest";

const set = vi.fn();
const del = vi.fn();
vi.mock("next/headers", () => ({
  cookies: async () => ({ set, delete: del }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const requireActionPermission = vi.fn();
vi.mock("@/lib/auth/action-guards", () => ({
  requireActionPermission: (...args: unknown[]) =>
    requireActionPermission(...args),
}));
const findUnique = vi.fn();
vi.mock("@/lib/utils/prisma", () => ({
  prisma: {
    event: { findUnique: (...args: unknown[]) => findUnique(...args) },
  },
}));
const getEventTestState = vi.fn();
vi.mock("@/lib/events/event-test-server", () => ({
  getEventTestState: () => getEventTestState(),
}));

const { setEventTestAction } = await import("./event-test-actions");

beforeEach(() => {
  vi.clearAllMocks();
  requireActionPermission.mockResolvedValue({});
  getEventTestState.mockResolvedValue({ kind: "off" });
});

describe("setEventTestAction (#742)", () => {
  it("is admin-only", async () => {
    requireActionPermission.mockRejectedValue(new Error("403"));
    await expect(setEventTestAction(true, "e9")).rejects.toThrow("403");
    expect(requireActionPermission).toHaveBeenCalledWith("admin:access");
    expect(set).not.toHaveBeenCalled();
  });

  it("sets a readable cookie with the given event", async () => {
    findUnique.mockResolvedValue({ id: "e9" });

    expect(await setEventTestAction(true, "e9")).toEqual({ eventId: "e9" });
    expect(set).toHaveBeenCalledWith(
      "event-test",
      "e9",
      expect.objectContaining({ httpOnly: false, sameSite: "lax", path: "/" }),
    );
  });

  it("refuses while a test runs for another event", async () => {
    getEventTestState.mockResolvedValue({
      kind: "active",
      eventId: "e1",
      title: "Spielefest",
    });
    expect(await setEventTestAction(true, "e9")).toEqual({
      error: "Der Event-Test für „Spielefest“ läuft noch — beende ihn zuerst.",
    });
    expect(set).not.toHaveBeenCalled();
  });

  it("reports an error for an unknown event", async () => {
    findUnique.mockResolvedValue(null);
    expect(await setEventTestAction(true, "nope")).toEqual({
      error: "Event nicht gefunden.",
    });
    expect(set).not.toHaveBeenCalled();
  });

  it("removes the cookie when switched off", async () => {
    expect(await setEventTestAction(false, "e9")).toEqual({ eventId: null });
    expect(del).toHaveBeenCalledWith("event-test");
  });
});
