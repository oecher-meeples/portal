import { beforeEach, describe, expect, it, vi } from "vitest";
import { revalidatePath } from "next/cache";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
const requireActionPermissionMock = vi.fn();
vi.mock("@/lib/auth/action-guards", () => ({
  requireActionPermission: (...args: unknown[]) =>
    requireActionPermissionMock(...args),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
const hintMock = vi.fn();
vi.mock("@/lib/ludothek/loan-hints", () => ({
  loadLoanHint: (...args: unknown[]) => hintMock(...args),
}));
const confirmMock = vi.fn();
const reportMock = vi.fn();
vi.mock("@/lib/ludothek/game-copy-checks", () => ({
  confirmGameCopyCheck: (...args: unknown[]) => confirmMock(...args),
  reportGameCopyDefect: (...args: unknown[]) => reportMock(...args),
}));

const actions = await import("./event-return-actions");

const ACCESS = [
  "event:games",
  { eventRole: { eventId: "event-1" }, eventOperate: { eventId: "event-1" } },
];

beforeEach(() => {
  vi.clearAllMocks();
  requireActionPermissionMock.mockResolvedValue({ meeple: { id: "meeple-1" } });
  hintMock.mockResolvedValue({ title: "Catan" });
});

describe("eventReturnStateAction (#1079)", () => {
  it.each([
    ["ACTIVE", true],
    ["MAINTENANCE", false],
  ])("a copy in %s is reissuable: %s", async (status, reissuable) => {
    prismaMock.gameCopy.findUnique.mockResolvedValue({ status } as never);

    expect(
      await actions.eventReturnStateAction("event-1", { gameCopyId: "c1" }),
    ).toMatchObject({ value: { reissuable } });
    expect(requireActionPermissionMock).toHaveBeenCalledWith(...ACCESS);
  });

  it("a private copy is always reissuable", async () => {
    expect(
      await actions.eventReturnStateAction("event-1", { privateEntryId: "e1" }),
    ).toMatchObject({ value: { reissuable: true } });
  });
});

describe("finishEventReturnAction", () => {
  it("reloads the loan views", async () => {
    await actions.finishEventReturnAction("event-1");

    expect(revalidatePath).toHaveBeenCalledWith("/event-ausleihe");
    expect(revalidatePath).toHaveBeenCalledWith("/ludothek", "layout");
  });
});

describe("checks after an event return", () => {
  it("records them with the event right, without ludothek:borrow", async () => {
    prismaMock.eventLoan.findFirst.mockResolvedValue({ id: "l1" } as never);

    await actions.confirmReturnedCopyAction("event-1", "c1", "ok", true);
    await actions.reportReturnedCopyDefectAction(
      "event-1",
      "c1",
      "beschaedigt",
      "Riss",
      false,
    );

    expect(confirmMock).toHaveBeenCalledWith("c1", "meeple-1", "ok", true);
    expect(reportMock).toHaveBeenCalledWith(
      "c1",
      "meeple-1",
      "beschaedigt",
      "Riss",
      false,
    );
    expect(requireActionPermissionMock).toHaveBeenCalledWith(...ACCESS);
    expect(prismaMock.eventLoan.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          eventId: "event-1",
          gameCopyId: "c1",
          returnedAt: { not: null },
        },
      }),
    );
  });

  it("refuses a copy that was not returned at this event", async () => {
    prismaMock.eventLoan.findFirst.mockResolvedValue(null);

    await expect(
      actions.confirmReturnedCopyAction("event-1", "c9", "", false),
    ).rejects.toThrow("nicht zurückgenommen");
    expect(confirmMock).not.toHaveBeenCalled();
  });
});
