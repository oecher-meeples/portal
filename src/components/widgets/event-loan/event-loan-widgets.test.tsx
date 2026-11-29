import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
} from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
const issueActionMock = vi.fn();
const candidatesActionMock = vi.fn();
vi.mock("@/lib/events/event-loan-actions", () => ({
  issueEventLoanAction: (...args: unknown[]) => issueActionMock(...args),
  findIssueCandidatesAction: (...args: unknown[]) =>
    candidatesActionMock(...args),
}));

const { EventLoanConflictDialog } =
  await import("./event-loan-conflict-dialog");
const { EventLoanCandidatePicker } =
  await import("./event-loan-candidate-picker");
const { useEventLoanIssue } = await import("./use-event-loan-issue");

const TITLE = { id: "bg-1", title: "Catan", imageUrl: null };
const CLUB = { kind: "club", gameCopyId: "c1", inventoryNumber: 4 } as const;
const PRIVATE = {
  kind: "private",
  privateEntryId: "e1",
  ownerName: "Lea",
  inventoryLabel: "pinv-3",
} as const;

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("EventLoanConflictDialog (#721)", () => {
  const conflict = {
    target: { gameCopyId: "c1" },
    boardGameId: "bg-1",
    issuedAt: new Date("2027-05-10T10:00:00Z"),
    issuedByName: "Lea",
  };

  it.each([
    ["Alte Ausleihe abschließen, nächste anlegen", "close-previous"],
    ["Alte Ausleihe löschen, neu anlegen", "delete-previous"],
    ["Privates Spiel ausgeben", "private"],
  ])("%s calls onChoose(%s)", (label, choice) => {
    const onChoose = vi.fn();
    render(
      <EventLoanConflictDialog
        conflict={conflict}
        pending={false}
        error={null}
        onChoose={onChoose}
        onCancel={vi.fn()}
      />,
    );

    screen.getByRole("button", { name: label }).click();

    expect(onChoose).toHaveBeenCalledWith(choice);
  });

  it("Abbrechen calls onCancel", () => {
    const onCancel = vi.fn();
    render(
      <EventLoanConflictDialog
        conflict={conflict}
        pending={false}
        error={null}
        onChoose={vi.fn()}
        onCancel={onCancel}
      />,
    );

    screen.getByRole("button", { name: "Abbrechen" }).click();

    expect(onCancel).toHaveBeenCalled();
  });

  it("renders nothing without a conflict", () => {
    render(
      <EventLoanConflictDialog
        conflict={null}
        pending={false}
        error={null}
        onChoose={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.queryByRole("button", { name: "Abbrechen" })).toBeNull();
  });
});

describe("EventLoanCandidatePicker (#721)", () => {
  it("labels club and private copies and picks on click", () => {
    const onPick = vi.fn();
    render(
      <EventLoanCandidatePicker
        candidates={[CLUB, PRIVATE]}
        privateOnly={false}
        pending={false}
        error={null}
        onPick={onPick}
        onCancel={vi.fn()}
      />,
    );

    screen.getByRole("button", { name: "Verein #4" }).click();
    screen.getByRole("button", { name: "Lea · pinv-3" }).click();

    expect(onPick).toHaveBeenNthCalledWith(1, CLUB);
    expect(onPick).toHaveBeenNthCalledWith(2, PRIVATE);
  });
});

describe("useEventLoanIssue (#721)", () => {
  it("issues directly and reports the title", async () => {
    issueActionMock.mockResolvedValue({ success: true, title: TITLE });
    const onIssued = vi.fn();
    const { result } = renderHook(() =>
      useEventLoanIssue("event-1", { onIssued }),
    );

    await act(() => result.current.issue({ gameCopyId: "c1" }));

    expect(issueActionMock).toHaveBeenCalledWith(
      "event-1",
      { gameCopyId: "c1" },
      undefined,
    );
    expect(onIssued).toHaveBeenCalledWith(TITLE);
    expect(result.current.state.step).toBe("idle");
  });

  it("enters the conflict step and resolves with the chosen option", async () => {
    issueActionMock.mockResolvedValueOnce({
      conflict: { loanId: "l1", issuedAt: new Date(), issuedByName: "Lea" },
      boardGameId: "bg-1",
    });
    const { result } = renderHook(() => useEventLoanIssue("event-1"));

    await act(() => result.current.issue({ gameCopyId: "c1" }));
    expect(result.current.state.step).toBe("conflict");

    issueActionMock.mockResolvedValueOnce({ success: true, title: TITLE });
    await act(() => result.current.resolveConflict("close-previous"));

    expect(issueActionMock).toHaveBeenLastCalledWith(
      "event-1",
      { gameCopyId: "c1" },
      "close-previous",
    );
    expect(result.current.state.step).toBe("idle");
  });

  it("the private option lists only private candidates of the title", async () => {
    issueActionMock.mockResolvedValueOnce({
      conflict: { loanId: "l1", issuedAt: new Date(), issuedByName: "Lea" },
      boardGameId: "bg-1",
    });
    candidatesActionMock.mockResolvedValue({ success: true, value: [PRIVATE] });
    const { result } = renderHook(() => useEventLoanIssue("event-1"));

    await act(() => result.current.issue({ gameCopyId: "c1" }));
    await act(() => result.current.resolveConflict("private"));

    expect(candidatesActionMock).toHaveBeenCalledWith("event-1", "bg-1", true);
    expect(result.current.state).toEqual({
      step: "pick",
      candidates: [PRIVATE],
      privateOnly: true,
    });
  });

  it("title scan: picking a candidate issues it", async () => {
    candidatesActionMock.mockResolvedValue({ success: true, value: [CLUB] });
    issueActionMock.mockResolvedValue({ success: true, title: TITLE });
    const { result } = renderHook(() => useEventLoanIssue("event-1"));

    await act(() => result.current.startTitle("bg-1"));
    await act(() => result.current.pick(CLUB));

    expect(issueActionMock).toHaveBeenCalledWith(
      "event-1",
      { gameCopyId: "c1" },
      undefined,
    );
  });

  it("title scan without a candidate shows the message", async () => {
    candidatesActionMock.mockResolvedValue({ success: true, value: [] });
    const { result } = renderHook(() => useEventLoanIssue("event-1"));

    await act(() => result.current.startTitle("bg-1"));

    expect(result.current.error).toBe("Kein freies Exemplar dieses Titels.");
    expect(result.current.state.step).toBe("idle");
  });

  it("surfaces an action error", async () => {
    issueActionMock.mockResolvedValue({
      error: "Exemplar ist diesem Event nicht zugeordnet.",
    });
    const { result } = renderHook(() => useEventLoanIssue("event-1"));

    await act(() => result.current.issue({ gameCopyId: "c1" }));

    expect(result.current.error).toBe(
      "Exemplar ist diesem Event nicht zugeordnet.",
    );
  });
});
