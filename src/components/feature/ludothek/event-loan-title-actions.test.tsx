import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
const issueMock = vi.fn();
const returnMock = vi.fn();
vi.mock("@/lib/events/event-loan-actions", () => ({
  issueEventLoanAction: (...a: unknown[]) => issueMock(...a),
  returnEventLoanAction: (...a: unknown[]) => returnMock(...a),
  findIssueCandidatesAction: vi.fn(),
  findOpenLoansForTitleAction: vi.fn(),
}));

const { eventLoanTitleAction } = await import("./event-loan-title-actions");

const STATE = { eventId: "event-1", gameCopyId: "copy-1" };
const TITLE = { id: "bg-1", title: "Catan", imageUrl: null };

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("eventLoanTitleAction (#725)", () => {
  it("returns nothing when the visibility rule yields no state", () => {
    expect(eventLoanTitleAction(null)).toBeNull();
  });

  it("offers Herausgeben for a free copy and Zurücknehmen for an open loan", () => {
    expect(eventLoanTitleAction({ ...STATE, open: false })?.label).toBe(
      "Herausgeben",
    );
    expect(eventLoanTitleAction({ ...STATE, open: true })?.label).toBe(
      "Zurücknehmen",
    );
  });

  it("issues through the shared action when confirmed", async () => {
    issueMock.mockResolvedValue({ success: true, title: TITLE });
    render(<>{eventLoanTitleAction({ ...STATE, open: false })?.node}</>);

    await act(async () =>
      screen.getByRole("button", { name: "Herausgeben" }).click(),
    );
    const submit = (
      await screen.findAllByRole("button", { name: "Herausgeben" })
    ).at(-1)!;
    await act(async () => submit.click());

    expect(issueMock).toHaveBeenCalledWith(
      "event-1",
      { gameCopyId: "copy-1" },
      undefined,
    );
  });

  it("opens the shared conflict dialog when the copy is already on loan", async () => {
    issueMock.mockResolvedValue({
      conflict: { loanId: "l1", issuedAt: new Date(), issuedByName: "Lea" },
      boardGameId: "bg-1",
    });
    render(<>{eventLoanTitleAction({ ...STATE, open: false })?.node}</>);

    await act(async () =>
      screen.getByRole("button", { name: "Herausgeben" }).click(),
    );
    const submit = (
      await screen.findAllByRole("button", { name: "Herausgeben" })
    ).at(-1)!;
    await act(async () => submit.click());

    expect(
      await screen.findByText("Exemplar ist bereits verliehen"),
    ).toBeTruthy();
  });

  it("returns through the shared action when confirmed", async () => {
    returnMock.mockResolvedValue({ success: true, title: TITLE });
    render(<>{eventLoanTitleAction({ ...STATE, open: true })?.node}</>);

    await act(async () =>
      screen.getByRole("button", { name: "Zurücknehmen" }).click(),
    );
    const submit = (
      await screen.findAllByRole("button", { name: "Zurücknehmen" })
    ).at(-1)!;
    await act(async () => submit.click());

    expect(returnMock).toHaveBeenCalledWith("event-1", {
      gameCopyId: "copy-1",
    });
  });
});
