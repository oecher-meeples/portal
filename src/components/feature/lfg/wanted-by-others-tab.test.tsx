import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { WantedByOthersTab } from "@/components/feature/lfg/wanted-by-others-tab";
import { parseWantedParams } from "@/lib/ludothek/wanted-by-others-params";

vi.mock("@/components/feature/lfg/wanted-title-card", () => ({
  WantedTitleCard: ({ item }: { item: { title: string } }) => (
    <div>{item.title}</div>
  ),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));

class FakeIntersectionObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const params = parseWantedParams({});

describe("WantedByOthersTab (#929)", () => {
  it("shows the empty state with a hint to the profile card", () => {
    render(
      <WantedByOthersTab
        params={params}
        page={{ items: [], total: 0, hasMore: false }}
        boardGameOptions={[]}
        viewerAddress={null}
      />,
    );
    expect(
      screen.getByText(/Gerade möchte niemand sonst etwas spielen/),
    ).toBeInTheDocument();
    expect(screen.queryByText("Alle Spiele geladen.")).not.toBeInTheDocument();
  });

  it("renders sort and filter links from the URL state and no load-more button (#960)", () => {
    render(
      <WantedByOthersTab
        params={parseWantedParams({ iOwn: "1" })}
        page={{
          items: [{ boardGameId: "a", title: "Azul" } as never],
          total: 30,
          hasMore: true,
        }}
        boardGameOptions={[]}
        viewerAddress={null}
      />,
    );
    expect(screen.getByText("Azul")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "A–Z" })).toHaveAttribute(
      "href",
      "/lfg?tab=wunsch&sort=title&iOwn=1",
    );
    expect(screen.queryByText("Mehr laden")).not.toBeInTheDocument();
    expect(screen.queryByText("Alle Spiele geladen.")).not.toBeInTheDocument();
  });

  it("shows the end hint once everything is loaded (#960)", () => {
    render(
      <WantedByOthersTab
        params={params}
        page={{
          items: [{ boardGameId: "a", title: "Azul" } as never],
          total: 1,
          hasMore: false,
        }}
        boardGameOptions={[]}
        viewerAddress={null}
      />,
    );
    expect(screen.getByText("Alle Spiele geladen.")).toBeInTheDocument();
  });
});
