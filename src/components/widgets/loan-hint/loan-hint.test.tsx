import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { loanHint, loanHintsAction } from "@/lib/__mocks__/loan-hint-actions";

vi.mock(
  "@/lib/ludothek/loan-hint-actions",
  () => import("@/lib/__mocks__/loan-hint-actions"),
);

const { LoanHintDialog, useLoanHint } = await import("./loan-hint-dialog");
const { LoanSummaryDialog, useLoanSummary } =
  await import("./loan-summary-dialog");

const WITH_REPORT = loanHint({
  reports: [
    {
      checkedAt: new Date("2026-11-01T10:00:00Z"),
      result: "INCOMPLETE",
      note: "1 Würfel fehlt",
      fullyChecked: false,
    },
  ],
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const book = vi.fn(async () => ({ success: true as const }));

function Booking() {
  const hint = useLoanHint();
  return (
    <>
      <button onClick={() => void hint.afterHint("copy-1", book)}>
        buchen
      </button>
      <LoanHintDialog {...hint.dialog} />
    </>
  );
}

describe("useLoanHint (#1075)", () => {
  it("books right away when there is nothing to report", async () => {
    render(<Booking />);

    fireEvent.click(screen.getByText("buchen"));

    await waitFor(() => expect(book).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it.each([
    ["OK", 1],
    ["Abbrechen", 0],
  ])("shows the reports and books %s → %i times", async (button, times) => {
    loanHintsAction.mockResolvedValueOnce({ value: [WITH_REPORT] });
    render(<Booking />);

    fireEvent.click(screen.getByText("buchen"));
    expect(await screen.findByText("1 Würfel fehlt")).toBeInTheDocument();
    expect(book).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: button }));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(book).toHaveBeenCalledTimes(times);
  });
});

function Series() {
  const loans = useLoanSummary();
  return (
    <>
      <button onClick={() => loans.add("a", "b", "a")}>sammeln</button>
      <button onClick={() => void loans.show()}>fertig</button>
      <LoanSummaryDialog {...loans.dialog} />
    </>
  );
}

describe("useLoanSummary (#1075)", () => {
  it("shows one dialog with the count of the lent copies", async () => {
    loanHintsAction.mockResolvedValueOnce({ value: [WITH_REPORT, loanHint()] });
    render(<Series />);

    fireEvent.click(screen.getByText("sammeln"));
    fireEvent.click(screen.getByText("fertig"));

    expect(
      await screen.findByText("2 Exemplare ausgeliehen"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("1 Exemplar mit Hinweisen, 1 ohne."),
    ).toBeInTheDocument();
    expect(loanHintsAction).toHaveBeenCalledWith(["a", "b"]);
  });
});
