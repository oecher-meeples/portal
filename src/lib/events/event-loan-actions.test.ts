import { beforeEach, describe, expect, it, vi } from "vitest";

const requireActionPermissionMock = vi.fn();
vi.mock("@/lib/auth/action-guards", () => ({
  requireActionPermission: (...args: unknown[]) =>
    requireActionPermissionMock(...args),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const moveMock = vi.fn();
const previewMock = vi.fn();
vi.mock("@/lib/events/event-unit-relocation", () => ({
  moveDirectEventGamesToUnsortiert: (...args: unknown[]) => moveMock(...args),
  previewDirectEventGamesMove: (...args: unknown[]) => previewMock(...args),
}));

const { moveDirectEventGamesToUnsortiertAction, previewMoveDirectEventGames } =
  await import("./event-loan-actions");

beforeEach(() => {
  vi.clearAllMocks();
  requireActionPermissionMock.mockResolvedValue({ meeple: { id: "meeple-1" } });
});

describe("event loan actions (#718)", () => {
  it("requires event:games and moves with the acting meeple", async () => {
    moveMock.mockResolvedValue({ moved: 3, skippedOnLoan: [] });

    const result = await moveDirectEventGamesToUnsortiertAction("event-1");

    expect(requireActionPermissionMock).toHaveBeenCalledWith("event:games");
    expect(moveMock).toHaveBeenCalledWith({
      eventId: "event-1",
      actorMeepleId: "meeple-1",
    });
    expect(result).toEqual({
      success: true,
      value: { moved: 3, skippedOnLoan: [] },
    });
  });

  it("returns the preview for the confirmation dialog", async () => {
    previewMock.mockResolvedValue({ movableCount: 2, skippedOnLoan: [] });

    expect(await previewMoveDirectEventGames("event-1")).toEqual({
      success: true,
      value: { movableCount: 2, skippedOnLoan: [] },
    });
  });
});
