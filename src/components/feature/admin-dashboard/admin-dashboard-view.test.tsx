import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { AdminDashboardView } from "@/components/feature/admin-dashboard/admin-dashboard-view";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/lib/auth/login-lock-actions", () => ({
  releaseLoginLock: vi.fn(),
  sendLockPasswordReset: vi.fn(),
}));

afterEach(cleanup);

const STATS = {
  activeMembers: 1,
  openLoans: 1,
  openInvites: 1,
  gamesInStock: 1,
  unregisteredGames: 1,
  openChecks: 1,
  activeEvents: 1,
};

const card = (key: string, label: string, urgency: "warning" | "danger") => ({
  key,
  label,
  count: 2,
  href: "/admin/x",
  urgency,
});

function renderDashboard(
  props: Partial<Parameters<typeof AdminDashboardView>[0]> = {},
) {
  render(
    <AdminDashboardView
      stats={STATS}
      eventPlanning={null}
      actionCards={[]}
      coveredAreas={["Prüfungen offen"]}
      blobStorageUsage={null}
      neonStorageUsage={null}
      loginLocks={[]}
      recentAdminLogins={null}
      {...props}
    />,
  );
}

const section = () => screen.getByRole("region", { name: "Handlungsbedarf" });

describe("AdminDashboardView — Handlungsbedarf (#858)", () => {
  it("shows open items above the info tiles, with their urgency", () => {
    renderDashboard({
      actionCards: [
        card("iban", "Offene IBAN-Änderungen", "warning"),
        card("disputes", "Abgelehnte Buchungen", "danger"),
      ],
    });

    expect(section()).toHaveTextContent("HandlungsbedarfOffene IBAN");
    expect(section()).toHaveTextContent("Dringend");
    expect(
      section().compareDocumentPosition(screen.getByText("Aktive Mitglieder")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("shows the green card when nothing is open", () => {
    renderDashboard();

    expect(
      screen.getByRole("button", { name: "Kein Handlungsbedarf" }),
    ).toBeInTheDocument();
  });

  it.each([
    [40, false],
    [80, true],
  ])("moves a storage card at %i %% accordingly", (percent, isUrgent) => {
    renderDashboard({
      blobStorageUsage: { percent, used: 1, limit: 2 },
    });

    expect(section().textContent?.includes("Blob-Speicher")).toBe(isUrgent);
  });

  it("hides an ignored login lock for 48 hours only", () => {
    const lock = {
      email: "ben@x.de",
      name: "Ben",
      failCount: 20,
      hasAccount: true,
      isManuallyLocked: false,
    };
    localStorage.setItem(
      "admin:ignored-login-locks",
      JSON.stringify({ "ben@x.de": Date.now() - 47 * 3_600_000 }),
    );
    renderDashboard({ loginLocks: [lock] });
    expect(screen.queryByText("Ben")).not.toBeInTheDocument();
    cleanup();

    localStorage.setItem(
      "admin:ignored-login-locks",
      JSON.stringify({ "ben@x.de": Date.now() - 49 * 3_600_000 }),
    );
    renderDashboard({ loginLocks: [lock] });
    expect(screen.getByRole("button", { name: "Ben" })).toBeInTheDocument();
    localStorage.clear();
  });
});

describe("AdminDashboardView — Event-Planungs-Cards (#681)", () => {
  const BASE = {
    stats: STATS,
    actionCards: [],
    coveredAreas: [],
    blobStorageUsage: null,
    neonStorageUsage: null,
    loginLocks: [],
    recentAdminLogins: null,
  };
  const EVENT = {
    id: "e1",
    title: "Spieletag",
    visibility: "DRAFT" as const,
    helperPhase: "PLANNING" as const,
    shiftCount: 5,
    coveragePercent: 60,
    bookingCount: 12,
    confirmedCount: 9,
  };

  it("renders no section without events:manage (null)", () => {
    render(<AdminDashboardView {...BASE} eventPlanning={null} />);

    expect(screen.queryByText("Events in Planung")).not.toBeInTheDocument();
  });

  it("shows title link, visibility pill and coverage in the planning phase", () => {
    render(<AdminDashboardView {...BASE} eventPlanning={[EVENT]} />);

    expect(screen.getByRole("link", { name: "Spieletag" })).toHaveAttribute(
      "href",
      "/admin/events/e1",
    );
    expect(screen.getByText("Event-Entwurf")).toBeInTheDocument();
    expect(screen.getByText("Planungsphase: 60 % von 5")).toBeInTheDocument();
  });

  it("shows confirmations a/b once confirmation is requested", () => {
    render(
      <AdminDashboardView
        {...BASE}
        eventPlanning={[{ ...EVENT, helperPhase: "CONFIRMATION_REQUESTED" }]}
      />,
    );

    expect(screen.getByText("Bestätigungen: 9/12")).toBeInTheDocument();
    expect(screen.queryByText(/Planungsphase:/)).not.toBeInTheDocument();
  });

  it("shows only title and pill for an event without shifts", () => {
    render(
      <AdminDashboardView
        {...BASE}
        eventPlanning={[
          { ...EVENT, shiftCount: 0, coveragePercent: null, bookingCount: 0 },
        ]}
      />,
    );

    expect(screen.getByText("Event-Entwurf")).toBeInTheDocument();
    expect(screen.queryByText(/Planungsphase:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Bestätigungen:/)).not.toBeInTheDocument();
  });
});
