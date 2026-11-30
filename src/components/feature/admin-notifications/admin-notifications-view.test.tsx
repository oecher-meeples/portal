import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { AdminNotificationsView } from "./admin-notifications-view";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/lib/notifications/actions", () => ({
  createManualNotification: vi.fn(),
  setManualNotificationActive: vi.fn(),
  deleteManualNotification: vi.fn(),
  setAutomatedNotificationDisabled: vi.fn(),
  updateAutomatedNotification: vi.fn(),
  resetAutomatedNotification: vi.fn(),
}));

afterEach(cleanup);

const AUTOMATED_ROW = {
  name: "db-fill-level",
  label: "DB-Füllstand",
  description: "Erscheint bei hohem Füllstand.",
  message: "Füllstand {prozent}",
  placeholders: { prozent: "Füllstand in Prozent" },
  audienceOverridden: false,
  audienceRoleIds: [],
  type: "danger" as const,
  audienceRoles: ["Admin"],
  closeable: "no" as const,
  isDisabled: false,
  isOverridden: false,
};

describe("AdminNotificationsView (#339)", () => {
  it("shows an empty-state hint when no manual notifications exist", () => {
    render(<AdminNotificationsView manual={[]} automated={[]} roles={[]} />);

    expect(
      screen.getByText("Noch keine manuellen Benachrichtigungen angelegt."),
    ).toBeInTheDocument();
  });

  it("lists a manual notification with its name, type and status", () => {
    render(
      <AdminNotificationsView
        manual={[
          {
            id: "notif-1",
            name: "Wartung",
            type: "warning",
            audienceRoles: [],
            closeable: "yes",
            message: "Geplante Wartung.",
            isActive: true,
          },
        ]}
        automated={[]}
        roles={[]}
      />,
    );

    expect(screen.getByText("Wartung")).toBeInTheDocument();
    expect(screen.getByText("Warnung")).toBeInTheDocument();
    expect(screen.getByText("aktiv")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Deaktivieren" }),
    ).toBeInTheDocument();
  });

  it("shows a hint instead of a table when no automated notifications are registered", () => {
    render(<AdminNotificationsView manual={[]} automated={[]} roles={[]} />);

    expect(
      screen.getByText(/Aktuell keine automatisierten Benachrichtigungen/),
    ).toBeInTheDocument();
  });

  it("lists an automated notification with a disable/enable toggle", () => {
    render(
      <AdminNotificationsView
        manual={[]}
        automated={[AUTOMATED_ROW]}
        roles={[]}
      />,
    );

    expect(screen.getByText("DB-Füllstand")).toBeInTheDocument();
    expect(
      screen.getByText("Erscheint bei hohem Füllstand."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Deaktivieren" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Bearbeiten" }),
    ).toBeInTheDocument();
    // Ohne Abweichung vom Code-Default gibt es nichts zurückzusetzen.
    expect(screen.queryByRole("button", { name: "Zurücksetzen" })).toBeNull();
  });

  it("marks an overridden automated notification and offers a reset", () => {
    render(
      <AdminNotificationsView
        manual={[]}
        automated={[{ ...AUTOMATED_ROW, isOverridden: true }]}
        roles={[]}
      />,
    );

    expect(screen.getByText("(angepasst)")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Zurücksetzen" }),
    ).toBeInTheDocument();
  });
});
