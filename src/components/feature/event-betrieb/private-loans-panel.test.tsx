import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock(
  "@/lib/ludothek/loan-hint-actions",
  () => import("@/lib/__mocks__/loan-hint-actions"),
);
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/events/event-loan-actions", () => ({
  issuePrivateLoanAction: vi.fn(),
  returnPrivateLoanAction: vi.fn(),
}));
vi.mock("@/lib/members/contact-dialog", () => ({
  fetchContactDialogMeeple: vi.fn(),
}));

afterEach(cleanup);

const { PrivateLoansPanel } = await import("./private-loans-panel");

const loan = (id: string, status: "OFFERED" | "LOANED") => ({
  id,
  status,
  boardGame: { id: `bg-${id}`, title: `Spiel ${id}`, slug: id },
  owner: {
    id: "m1",
    displayName: "Anna",
    profilePictureUrl: null,
    profilePictureVisibility: "INTERN" as const,
  },
});

describe("PrivateLoansPanel (#741)", () => {
  it("offers Ausgeben and Zurückgeben while the event runs", () => {
    render(
      <PrivateLoansPanel
        running
        loans={[loan("a", "OFFERED"), loan("b", "LOANED")]}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Ausgeben" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Zurückgeben" }),
    ).toBeInTheDocument();
  });

  it("is read-only with a hint when the selected event is not running", () => {
    render(
      <PrivateLoansPanel
        running={false}
        loans={[loan("a", "OFFERED"), loan("b", "LOANED")]}
      />,
    );

    expect(screen.getByText("Spiel a")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ausgeben" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Zurückgeben" })).toBeNull();
    expect(
      screen.getByText("Verleih nur während des Events."),
    ).toBeInTheDocument();
  });
});
