import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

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
const noticeMock = vi.fn();
vi.mock("@/lib/events/event-loan-actions", () => ({
  issueEventLoanAction: (...a: unknown[]) => issueMock(...a),
  returnEventLoanAction: (...a: unknown[]) => returnMock(...a),
  findIssueCandidatesAction: vi.fn(),
  findOpenLoansForTitleAction: vi.fn(),
  eventLoanNoticeAction: (...a: unknown[]) => noticeMock(...a),
}));

const { eventLoanTitleAction } = await import("./event-loan-title-actions");
const { GameTitleActions } = await import("./game-title-actions");

const STATE = { eventId: "event-1", gameCopyId: "copy-1" };
const TITLE = { id: "bg-1", title: "Catan", imageUrl: null };

beforeEach(() => {
  vi.clearAllMocks();
  noticeMock.mockResolvedValue({
    success: true,
    value: { title: "Catan", appRequired: null, reports: [] },
  });
});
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

describe("Hinweise auf der Spieledetailseite (#1037)", () => {
  async function submitWithWarning(open: boolean, label: string) {
    noticeMock.mockResolvedValue({
      success: true,
      value: {
        title: "Catan",
        appRequired: null,
        reports: [
          {
            checkedAt: new Date("2026-11-01T10:00:00Z"),
            result: "INCOMPLETE",
            note: "1 Würfel fehlt",
            fullyChecked: false,
          },
        ],
      },
    });
    issueMock.mockResolvedValue({ success: true, title: TITLE });
    returnMock.mockResolvedValue({ success: true, title: TITLE });
    render(<>{eventLoanTitleAction({ ...STATE, open })?.node}</>);

    await act(async () => screen.getByRole("button", { name: label }).click());
    const submit = (await screen.findAllByRole("button", { name: label })).at(
      -1,
    )!;
    await act(async () => submit.click());
    expect(await screen.findByText("1 Würfel fehlt")).toBeTruthy();
  }

  const press = (name: string) =>
    act(async () => screen.getByRole("button", { name }).click());

  it("issues only after OK", async () => {
    await submitWithWarning(false, "Herausgeben");
    expect(issueMock).not.toHaveBeenCalled();

    await press("OK");

    expect(issueMock).toHaveBeenCalledTimes(1);
  });

  it("books a return at once and then offers the next step (#1079)", async () => {
    returnMock.mockResolvedValue({ success: true, title: TITLE });
    render(<>{eventLoanTitleAction({ ...STATE, open: true })?.node}</>);

    await press("Zurücknehmen");
    const submit = (
      await screen.findAllByRole("button", { name: "Zurücknehmen" })
    ).at(-1)!;
    await act(async () => submit.click());

    expect(returnMock).toHaveBeenCalledTimes(1);
    expect(noticeMock).not.toHaveBeenCalled();
    expect(await screen.findByText("Catan zurückgenommen")).toBeTruthy();
  });

  it("shows the notice when issued from the title menu (#1052)", async () => {
    noticeMock.mockResolvedValue({
      success: true,
      value: {
        title: "Catan",
        appRequired: null,
        reports: [
          {
            checkedAt: new Date("2026-11-01T10:00:00Z"),
            result: "INCOMPLETE",
            note: "1 Würfel fehlt",
            fullyChecked: false,
          },
        ],
      },
    });
    const action = eventLoanTitleAction({ ...STATE, open: false })!;
    render(<GameTitleActions actions={[action]} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Weitere Aktionen" }));
    });
    const item = await screen.findByRole("menuitem", { name: "Herausgeben" });
    await act(async () => {
      fireEvent.click(item);
    });
    const submit = (
      await screen.findAllByRole("button", { name: "Herausgeben" })
    ).at(-1)!;
    await act(async () => submit.click());

    expect(await screen.findByText("1 Würfel fehlt")).toBeTruthy();
    expect(issueMock).not.toHaveBeenCalled();
  });

  it("books nothing after Abbrechen", async () => {
    await submitWithWarning(false, "Herausgeben");

    await press("Abbrechen");

    expect(issueMock).not.toHaveBeenCalled();
    expect(screen.queryByText("1 Würfel fehlt")).toBeNull();
  });
});
