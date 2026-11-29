import { beforeEach, describe, expect, it, vi } from "vitest";

const isGameInEventRoomMock = vi.fn();
vi.mock("@/lib/events/guest-area", () => ({
  isGameInEventRoom: (...a: unknown[]) => isGameInEventRoomMock(...a),
}));
const getOpenMock = vi.fn();
vi.mock("@/lib/events/event-loan-open", () => ({
  getOpenEventLoanFor: (...a: unknown[]) => getOpenMock(...a),
}));
const findCurrentEventMock = vi.fn();
vi.mock("@/lib/events/upcoming", () => ({
  findCurrentEvent: (...a: unknown[]) => findCurrentEventMock(...a),
}));

const { loadEventLoanButtonState } = await import("./event-loan-detail");
const { pickEventLoanCopyId } = await import("./event-loan-button");

const CLUB = (id: string) => ({ id, isPrivate: false });
const PRIVATE = (id: string) => ({ id, isPrivate: true });

describe("pickEventLoanCopyId (#725)", () => {
  it("takes the preselected club copy", () => {
    expect(pickEventLoanCopyId([CLUB("a"), CLUB("b")], "b")).toBe("b");
  });

  it("takes the only club copy without a preselection", () => {
    expect(pickEventLoanCopyId([CLUB("a"), PRIVATE("p")])).toBe("a");
  });

  it("offers nothing with several copies and no preselection", () => {
    expect(pickEventLoanCopyId([CLUB("a"), CLUB("b")])).toBeNull();
  });

  it("ignores a preselection that is private or unknown", () => {
    expect(pickEventLoanCopyId([CLUB("a"), PRIVATE("p")], "p")).toBeNull();
    expect(pickEventLoanCopyId([CLUB("a")], "x")).toBeNull();
  });
});

describe("loadEventLoanButtonState (#725)", () => {
  const input = { copies: [CLUB("a")], canEventGames: true };

  beforeEach(() => {
    vi.clearAllMocks();
    findCurrentEventMock.mockResolvedValue({ id: "event-1" });
    isGameInEventRoomMock.mockResolvedValue(true);
    getOpenMock.mockResolvedValue(null);
  });

  it("offers Herausgeben for a free copy in the room", async () => {
    expect(await loadEventLoanButtonState(input)).toEqual({
      eventId: "event-1",
      gameCopyId: "a",
      open: false,
    });
  });

  it("offers Zurücknehmen with an open loan", async () => {
    getOpenMock.mockResolvedValue({ id: "l1" });
    expect(await loadEventLoanButtonState(input)).toMatchObject({ open: true });
  });

  it("shows nothing without the permission", async () => {
    expect(
      await loadEventLoanButtonState({ ...input, canEventGames: false }),
    ).toBeNull();
    expect(findCurrentEventMock).not.toHaveBeenCalled();
  });

  it("shows nothing without a running event", async () => {
    findCurrentEventMock.mockResolvedValue(null);
    expect(await loadEventLoanButtonState(input)).toBeNull();
  });

  it("shows nothing for a copy outside the room", async () => {
    isGameInEventRoomMock.mockResolvedValue(false);
    expect(await loadEventLoanButtonState(input)).toBeNull();
  });

  it("shows nothing for several copies without a preselection", async () => {
    expect(
      await loadEventLoanButtonState({
        ...input,
        copies: [CLUB("a"), CLUB("b")],
      }),
    ).toBeNull();
  });
});
