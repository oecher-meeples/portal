import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { UnitOverviewRow } from "@/lib/ludothek/unit-overview";

afterEach(cleanup);

vi.mock(
  "@/lib/ludothek/loan-hint-actions",
  () => import("@/lib/__mocks__/loan-hint-actions"),
);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/components/feature/admin-einheiten/actions", () => ({}));
vi.mock("@/lib/ludothek/bulk-booking-actions", () => ({}));
vi.mock("@/lib/ludothek/holding-actions-external", () => ({}));
vi.mock("@/components/widgets/game-holding/game-actions-menu", () => ({
  GameActionsMenu: () => null,
}));
vi.mock("@/components/ui/use-media-query", () => ({
  useIsMobile: () => false,
}));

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
    locked: false,
    acceptsGames: true,
    keeperMeepleId: null,
    effectiveKeeperMeepleId: null,
    keeperName: null,
    keeperInheritedFrom: null,
    locationChain: "",
    gameCount: 0,
    deinventorisedCount: 0,
    gameSearchText: "",
  };
}

function renderBrowser(isAdmin: boolean) {
  render(
    <UnitBrowser
      units={[unit("REGAL"), unit("KISTE", "REGAL"), unit("TASCHE")]}
      games={[
        {
          copyId: "c",
          unitId: "KISTE",
          boardGameId: "g",
          boardGameSlug: "azul",
          title: "Azul",
          imageUrl: null,
          inventoryNumber: 7,
          zustand: "frei",
          deinventorised: null,
        },
      ]}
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

  it("shows the games of a branch as flat groups and removes them again", () => {
    renderBrowser(true);

    fireEvent.click(
      screen.getByRole("button", { name: "Spiele von REGAL anzeigen" }),
    );

    expect(screen.getByText("1 Spiel in der Liste")).toBeInTheDocument();
    expect(screen.getByText("Inv.-Nr. 7")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(2);

    fireEvent.click(
      screen.getByRole("button", { name: "KISTE aus der Liste nehmen" }),
    );

    expect(screen.getByText("0 Spiele in der Liste")).toBeInTheDocument();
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
