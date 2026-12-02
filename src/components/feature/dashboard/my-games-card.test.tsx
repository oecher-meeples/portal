import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock(
  "@/components/widgets/private-collection/private-collection-dialog",
  () => ({
    PrivateCollectionDialog: ({ open }: { open: boolean }) =>
      open ? <div role="dialog">Meine privaten Spiele (Dialog)</div> : null,
  }),
);

afterEach(cleanup);

const { MyGamesCard } = await import("./my-games-card");

const entry = (id: string, forTrade: boolean) => ({ id, forTrade }) as never;
const data = (entries: unknown[]) => ({
  entries: entries as never[],
  nextEvent: null,
  ownOffers: [],
});

describe("MyGamesCard (#927)", () => {
  it("shows imported and for-trade counts and opens the dialog on click", async () => {
    const entries = [
      ...Array.from({ length: 10 }, (_, i) => entry(`a${i}`, false)),
      entry("t1", true),
      entry("t2", true),
    ];
    render(<MyGamesCard data={data(entries)} />);

    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.queryByText(/schaltet weitere Funktionen frei/)).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: /Meine Spiele/ }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("hides the for-trade number at 0", () => {
    render(<MyGamesCard data={data([entry("a", false), entry("b", false)])} />);

    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.queryByText(/For Trade/)).toBeNull();
  });

  it("without an import: grey overlay with the hint and a link to the profile", () => {
    render(<MyGamesCard data={data([])} />);

    expect(
      screen.getByText(/schaltet weitere Funktionen frei/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Import im Profil/ }),
    ).toHaveAttribute("href", "/profil");
    expect(screen.queryByRole("button", { name: /Meine Spiele/ })).toBeNull();
  });
});
