import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";

vi.mock("@/lib/ludothek/game-copy-check-actions", () => ({}));
vi.mock(
  "@/lib/events/event-return-actions",
  () => import("@/lib/__mocks__/event-return-actions"),
);
vi.mock(
  "@/lib/ludothek/loan-hint-actions",
  () => import("@/lib/__mocks__/loan-hint-actions"),
);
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
  eventLoanNoticeAction: async () => ({
    value: { title: "Azul", appRequired: null, reports: [] },
  }),
}));

const { ControlledEventLoanDialog } = await import("./event-loan-dialogs");

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const TITLE = { id: "bg-1", title: "Azul", imageUrl: null };

async function submit(direction: "issue" | "return", label: string) {
  const onClose = vi.fn();
  render(
    <ControlledEventLoanDialog
      direction={direction}
      eventId="event-1"
      gameCopyId="copy-1"
      onClose={onClose}
    />,
  );
  await act(async () => screen.getByRole("button", { name: label }).click());
  return onClose;
}

describe("ControlledEventLoanDialog (#1045)", () => {
  it.each([
    ["issue", "Herausgeben", issueMock],
    ["return", "Zurücknehmen", returnMock],
  ] as const)(
    "closes after a successful %s",
    async (direction, label, mock) => {
      mock.mockResolvedValue({ success: true, title: TITLE });

      const onClose = await submit(direction, label);

      expect(mock).toHaveBeenCalled();
      if (direction === "return") {
        expect(onClose).not.toHaveBeenCalled();
        await act(async () =>
          screen.getByRole("button", { name: "Weiter" }).click(),
        );
      }
      expect(onClose).toHaveBeenCalled();
    },
  );

  it("stays around for the conflict dialog and closes after cancelling it", async () => {
    issueMock.mockResolvedValue({
      conflict: { loanId: "l1", issuedAt: new Date(), issuedByName: "Lea" },
      boardGameId: "bg-1",
    });

    const onClose = await submit("issue", "Herausgeben");

    expect(
      await screen.findByText("Exemplar ist bereits verliehen"),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    await act(async () =>
      screen.getByRole("button", { name: "Abbrechen" }).click(),
    );
    expect(onClose).toHaveBeenCalled();
  });
});
