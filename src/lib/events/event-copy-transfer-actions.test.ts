import { describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const guardMock = vi.fn(async () => ({ meeple: { id: "me" } }));
vi.mock("@/lib/auth/action-guards", () => ({
  requireActionPermission: (...args: unknown[]) => guardMock(...(args as [])),
}));
const transfer = {
  addCopyToEvent: vi.fn(async () => ({})),
  removeCopyFromEvent: vi.fn(async () => ({})),
  listEventAddTargets: vi.fn(async () => []),
  listEventRemoveTargets: vi.fn(async () => ({ targets: [] })),
};
vi.mock("@/lib/events/event-copy-transfer", () => transfer);

const actions = await import("./event-copy-transfer-actions");

describe("event copy transfer actions (#1045)", () => {
  it("books with the acting meeple, never via event:operate", async () => {
    await actions.addCopyToEventAction("event-1", "copy-1", "unit-1");
    await actions.removeCopyFromEventAction("event-1", "copy-1", "unit-2");

    expect(guardMock).toHaveBeenCalledWith(["event:games", "games:manage"], {
      eventRole: { eventId: "event-1" },
    });
    expect(transfer.addCopyToEvent).toHaveBeenCalledWith({
      eventId: "event-1",
      gameCopyId: "copy-1",
      toUnitId: "unit-1",
      actorMeepleId: "me",
    });
    expect(transfer.removeCopyFromEvent).toHaveBeenCalledWith(
      expect.objectContaining({ toUnitId: "unit-2" }),
    );
  });

  it("guards the target lists, too", async () => {
    guardMock.mockClear();

    await actions.listEventAddTargetsAction("event-1");
    await actions.listEventRemoveTargetsAction("event-1");

    expect(guardMock).toHaveBeenCalledTimes(2);
  });
});
