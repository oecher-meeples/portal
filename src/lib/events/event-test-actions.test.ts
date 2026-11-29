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
const listRecentEvents = vi.fn();
vi.mock("@/lib/events/event-selection", () => ({
  listRecentEvents: (...args: unknown[]) => listRecentEvents(...args),
}));

const { setEventTestAction } = await import("./event-test-actions");

beforeEach(() => {
  vi.clearAllMocks();
  requireActionPermission.mockResolvedValue({});
});

describe("setEventTestAction (#742)", () => {
  it("is admin-only", async () => {
    requireActionPermission.mockRejectedValue(new Error("403"));
    await expect(setEventTestAction(true)).rejects.toThrow("403");
    expect(requireActionPermission).toHaveBeenCalledWith("admin:access");
    expect(set).not.toHaveBeenCalled();
  });

  it("sets a readable cookie with the newest event", async () => {
    listRecentEvents.mockResolvedValue([{ id: "e9" }]);

    expect(await setEventTestAction(true)).toEqual({ eventId: "e9" });
    expect(listRecentEvents).toHaveBeenCalledWith(1);
    expect(set).toHaveBeenCalledWith(
      "event-test",
      "e9",
      expect.objectContaining({ httpOnly: false, sameSite: "lax", path: "/" }),
    );
  });

  it("reports an error without any event", async () => {
    listRecentEvents.mockResolvedValue([]);
    expect(await setEventTestAction(true)).toEqual({
      error: "Es gibt noch kein Event zum Testen.",
    });
    expect(set).not.toHaveBeenCalled();
  });

  it("removes the cookie when switched off", async () => {
    expect(await setEventTestAction(false)).toEqual({ eventId: null });
    expect(del).toHaveBeenCalledWith("event-test");
  });
});
