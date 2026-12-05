import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { UnitOverviewRow } from "@/lib/ludothek/unit-overview";

afterEach(cleanup);

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/components/feature/admin-einheiten/actions", () => ({}));

const { UnitBrowser } = await import("./unit-browser");

function unit(
  code: string,
  parentUnitId: string | null = null,
): UnitOverviewRow {
  return {
    id: code,
    code,
    kind: "BOX",
    label: `Label ${code}`,
    parentUnitId,
    locationNote: null,
    category: null,
    retired: false,
    keeperMeepleId: null,
    effectiveKeeperMeepleId: null,
    keeperName: null,
    keeperInheritedFrom: null,
    locationChain: "",
    gameCount: 0,
    gameSearchText: "",
  };
}

function renderBrowser(isAdmin: boolean) {
  render(
    <UnitBrowser
      units={[unit("REGAL"), unit("KISTE", "REGAL"), unit("TASCHE")]}
      isAdmin={isAdmin}
      menuContext={{
        moveOptions: [],
        eventTargets: [],
        keeperOptions: [],
        selfMeepleId: "me",
      }}
    />,
  );
}

describe("UnitBrowser (#1041)", () => {
  it("links the code to the detail page and offers drag handles to admins", () => {
    renderBrowser(true);

    expect(screen.getByRole("link", { name: "KISTE" })).toHaveAttribute(
      "href",
      "/admin/einheiten/KISTE",
    );
    expect(
      screen.getByRole("button", { name: "KISTE ziehen" }),
    ).toBeInTheDocument();
  });

  it("offers neither handle nor menu without games:manage", () => {
    renderBrowser(false);

    expect(screen.queryByRole("button", { name: /ziehen/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Aktionen:/ })).toBeNull();
    expect(
      screen.getAllByRole("button", { name: "Mir zuweisen" }),
    ).toHaveLength(3);
  });

  it("counts units hidden by the search and reveals them on click", () => {
    renderBrowser(true);

    fireEvent.change(screen.getByPlaceholderText(/Code, Label/), {
      target: { value: "kiste" },
    });
    expect(screen.queryByRole("link", { name: "TASCHE" })).toBeNull();

    fireEvent.click(screen.getByText(/\+ 1 weitere Aufbewahrungseinheit/));

    expect(screen.getByRole("link", { name: "TASCHE" })).toBeInTheDocument();
  });
});
