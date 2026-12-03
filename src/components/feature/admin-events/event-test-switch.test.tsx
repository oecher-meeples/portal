import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
const setEventTestAction = vi.fn();
vi.mock("@/lib/events/event-test-actions", () => ({
  setEventTestAction: (...args: unknown[]) => setEventTestAction(...args),
}));

const { EventTestSwitch } = await import("./event-test-switch");
const { writeEventTestFlag, EVENT_TEST_STORAGE_KEY } =
  await import("@/lib/events/event-test-flag");

afterEach(() => {
  cleanup();
  writeEventTestFlag(null);
  vi.clearAllMocks();
});

describe("EventTestSwitch (#742)", () => {
  it("switches on and mirrors the event into cookie and localStorage", async () => {
    setEventTestAction.mockResolvedValue({ eventId: "e1" });
    render(<EventTestSwitch eventId="e1" active={false} />);

    await userEvent.click(
      screen.getByRole("button", { name: "Event-Test einschalten" }),
    );

    expect(setEventTestAction).toHaveBeenCalledWith(true, "e1");
    expect(localStorage.getItem(EVENT_TEST_STORAGE_KEY)).toBe("e1");
    expect(document.cookie).toContain("event-test=e1");
  });

  it("switches off and removes cookie and localStorage entry", async () => {
    writeEventTestFlag("e1");
    setEventTestAction.mockResolvedValue({ eventId: null });
    render(<EventTestSwitch eventId="e1" active />);

    await userEvent.click(
      screen.getByRole("button", { name: "Event-Test ausschalten" }),
    );

    expect(setEventTestAction).toHaveBeenCalledWith(false, "e1");
    expect(localStorage.getItem(EVENT_TEST_STORAGE_KEY)).toBeNull();
    expect(document.cookie).not.toContain("event-test=e1");
  });

  it("is blocked with a hint while another event's test runs", () => {
    render(
      <EventTestSwitch eventId="e2" active={false} blockedBy="Spielefest" />,
    );

    expect(
      screen.getByRole("button", { name: "Event-Test einschalten" }),
    ).toBeDisabled();
    expect(screen.getByText(/„Spielefest“ läuft noch/)).toBeInTheDocument();
  });
});
