import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
const addTargetsMock = vi.fn();
const addMock = vi.fn();
const removeMock = vi.fn();
vi.mock("@/lib/events/event-copy-transfer-actions", () => ({
  listEventAddTargetsAction: () => addTargetsMock(),
  listEventRemoveTargetsAction: async () => ({
    defaultUnitId: "unsortiert",
    targets: [
      { id: "unsortiert", label: "Unsortiert" },
      { id: "cellar", label: "Keller" },
    ],
  }),
  addCopyToEventAction: (...args: unknown[]) => addMock(...args),
  removeCopyFromEventAction: (...args: unknown[]) => removeMock(...args),
}));

const { EventTransferDialog } = await import("./event-transfer-dialog");

beforeEach(() => {
  addMock.mockResolvedValue({ success: true });
  removeMock.mockResolvedValue({ success: true });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderDialog(action: "event-add" | "event-remove") {
  render(
    <EventTransferDialog
      action={action}
      event={{
        eventId: "event-1",
        title: "Spieletag",
        inEvent: action === "event-remove",
        onLoan: false,
        canLoan: true,
        canMove: true,
      }}
      gameCopyId="copy-1"
      open
      onOpenChange={vi.fn()}
    />,
  );
}

const submit = async (name: string) => {
  const button = screen.getByRole("button", { name });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
};

describe("EventTransferDialog (#1045)", () => {
  it("skips the choice when the event has a single unit", async () => {
    addTargetsMock.mockResolvedValue([{ id: "root", label: "Eventkiste" }]);
    renderDialog("event-add");

    expect(await screen.findByText(/Eventkiste/)).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();

    await submit("Hinzufügen");
    await waitFor(() =>
      expect(addMock).toHaveBeenCalledWith("event-1", "copy-1", "root"),
    );
  });

  it("lets me pick among several event units", async () => {
    addTargetsMock.mockResolvedValue([
      { id: "root", label: "Eventkiste" },
      { id: "shelf", label: "Regal" },
    ]);
    renderDialog("event-add");

    fireEvent.change(await screen.findByRole("combobox"), {
      target: { value: "shelf" },
    });
    await submit("Hinzufügen");

    await waitFor(() =>
      expect(addMock).toHaveBeenCalledWith("event-1", "copy-1", "shelf"),
    );
  });

  it("preselects Unsortiert when removing", async () => {
    renderDialog("event-remove");

    expect(await screen.findByRole("combobox")).toHaveValue("unsortiert");
    await submit("Entfernen");

    await waitFor(() =>
      expect(removeMock).toHaveBeenCalledWith(
        "event-1",
        "copy-1",
        "unsortiert",
      ),
    );
  });
});
