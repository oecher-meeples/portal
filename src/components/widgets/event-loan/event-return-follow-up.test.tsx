import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  confirmReturnedCopyAction,
  eventReturnStateAction,
  finishEventReturnAction,
} from "@/lib/__mocks__/event-return-actions";
import { loanHint } from "@/lib/__mocks__/loan-hint-actions";
import type { EventLoanTarget } from "@/lib/events/event-loan-open";

vi.mock(
  "@/lib/events/event-return-actions",
  () => import("@/lib/__mocks__/event-return-actions"),
);
vi.mock(
  "@/lib/ludothek/loan-hint-actions",
  () => import("@/lib/__mocks__/loan-hint-actions"),
);
vi.mock("@/lib/ludothek/game-copy-check-actions", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
const issueMock = vi.fn();
vi.mock("@/lib/events/event-loan-actions", () => ({
  issueEventLoanAction: (...args: unknown[]) => issueMock(...args),
}));

const { EventReturnFollowUpDialog, useEventReturnFollowUp } =
  await import("./event-return-follow-up");

const TITLE = { id: "bg-1", title: "Azul", imageUrl: null };
const onReissued = vi.fn();

function Harness({ target }: { target: EventLoanTarget }) {
  const followUp = useEventReturnFollowUp("event-1", { onReissued });
  return (
    <>
      <button onClick={() => followUp.open(target, TITLE)}>zurück</button>
      <EventReturnFollowUpDialog {...followUp.dialog} />
    </>
  );
}

async function open(target: EventLoanTarget = { gameCopyId: "copy-1" }) {
  render(<Harness target={target} />);
  fireEvent.click(screen.getByText("zurück"));
  await screen.findByRole("button", { name: "Wieder ausgeben" });
}

const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Dialog nach der Event-Rückgabe (#1079)", () => {
  it("shows the hints and reloads the page only after „Weiter“", async () => {
    eventReturnStateAction.mockResolvedValueOnce({
      value: {
        hint: loanHint({ appRequired: { message: "App laden." } }),
        reissuable: true,
      },
    });
    await open();

    expect(screen.getByText("App laden.")).toBeInTheDocument();
    expect(finishEventReturnAction).not.toHaveBeenCalled();

    click("Weiter");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(finishEventReturnAction).toHaveBeenCalledWith("event-1");
  });

  it("issues the copy again", async () => {
    issueMock.mockResolvedValue({ success: true, title: TITLE });
    await open();

    click("Wieder ausgeben");

    await waitFor(() => expect(onReissued).toHaveBeenCalledWith(TITLE));
    expect(issueMock).toHaveBeenCalledWith("event-1", { gameCopyId: "copy-1" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("stays open when issuing again fails", async () => {
    issueMock.mockResolvedValue({ error: "Gerade anderweitig herausgegeben." });
    await open();

    click("Wieder ausgeben");

    expect(
      await screen.findByText("Gerade anderweitig herausgegeben."),
    ).toBeInTheDocument();
    expect(onReissued).not.toHaveBeenCalled();
  });

  it("returns to the dialog after a check and hides reissue in maintenance", async () => {
    await open();
    eventReturnStateAction.mockResolvedValueOnce({
      value: { hint: loanHint(), reissuable: false },
    });

    click("Kontrolle einreichen");
    click("Vollständig — bestätigen");

    await waitFor(() =>
      expect(confirmReturnedCopyAction).toHaveBeenCalledWith(
        "event-1",
        "copy-1",
        "",
        false,
      ),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "Wieder ausgeben" }),
      ).toBeNull(),
    );
    expect(screen.getByRole("button", { name: "Weiter" })).toBeInTheDocument();
  });

  it("offers no check for a private copy", async () => {
    await open({ privateEntryId: "e1" });

    expect(
      screen.queryByRole("button", { name: "Kontrolle einreichen" }),
    ).toBeNull();
  });
});
