import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const { EventTestSync } = await import("./event-test-sync");
const { writeEventTestFlag, EVENT_TEST_STORAGE_KEY } =
  await import("@/lib/events/event-test-flag");

afterEach(() => {
  cleanup();
  writeEventTestFlag(null);
  localStorage.clear();
  vi.clearAllMocks();
});

describe("EventTestSync (#742)", () => {
  it("shows the banner while the flag is active", () => {
    render(<EventTestSync title="Spieletag" stale={false} />);
    expect(screen.getByRole("status")).toHaveTextContent("Event-Test aktiv");
    expect(screen.getByRole("status")).toHaveTextContent("Spieletag");
  });

  it("renders nothing and does not refresh without flag", () => {
    render(<EventTestSync title={null} stale={false} />);
    expect(screen.queryByRole("status")).toBeNull();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("restores the cookie from localStorage and reloads", () => {
    localStorage.setItem(EVENT_TEST_STORAGE_KEY, "e1");
    render(<EventTestSync title={null} stale={false} />);
    expect(document.cookie).toContain("event-test=e1");
    expect(refresh).toHaveBeenCalled();
  });

  it("clears cookie and localStorage when the event was deleted", () => {
    writeEventTestFlag("gone");
    render(<EventTestSync title={null} stale />);
    expect(document.cookie).not.toContain("event-test=gone");
    expect(localStorage.getItem(EVENT_TEST_STORAGE_KEY)).toBeNull();
    expect(refresh).toHaveBeenCalled();
  });
});
