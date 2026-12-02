import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("@/lib/ludothek/holding-dispute-actions", () => ({
  rejectOwnHolding: vi.fn(),
}));
vi.mock("@/lib/ludothek/holding-actions", () => ({
  scanConfirmHolding: vi.fn(),
}));
vi.mock(
  "@/components/widgets/private-collection/private-collection-dialog",
  () => ({
    PrivateCollectionDialog: () => null,
  }),
);
vi.mock("@/components/feature/dashboard/important-links-editor", () => ({
  ImportantLinksEditor: () => null,
}));

afterEach(cleanup);

const privateCollection = { entries: [], nextEvent: null, ownOffers: [] };

const { DashboardView } = await import("./dashboard-view");

function renderView(
  wantedExplainerGamesCount: number,
  unconfirmedShiftCount = 0,
  wishlistLfgCount = 0,
  internalNews: React.ComponentProps<typeof DashboardView>["internalNews"] = [],
) {
  return render(
    <DashboardView
      user={{ name: "Lea" } as never}
      meepleId="m-1"
      internalNews={internalNews}
      privateCollection={privateCollection}
      ownLoansCount={0}
      ownUnitContentsCount={0}
      unconfirmedHoldings={[]}
      disputes={[]}
      ownOpenLfgCount={0}
      upcomingShiftCount={0}
      wishlistLfgCount={wishlistLfgCount}
      importantLinks={[]}
      canManageLinks={false}
      resignationNotice={null}
      isAusgetreten={false}
      openHelperRequestEvent={null}
      wantedExplainerGamesCount={wantedExplainerGamesCount}
      unconfirmedShiftCount={unconfirmedShiftCount}
    />,
  );
}

describe("DashboardView — Erklärer gesucht (#666)", () => {
  it("shows the count and links to tab 1 with filter Gesucht", () => {
    renderView(3);

    const link = screen.getByRole("link", { name: /Erklärer gesucht/ });
    expect(link).toHaveTextContent("Für 3 Spiele werden Erklärer gesucht");
    expect(link).toHaveAttribute("href", "/erklaerbaeren?filter=gesucht");
  });

  it("uses the singular for one game", () => {
    renderView(1);

    expect(
      screen.getByRole("link", { name: /Erklärer gesucht/ }),
    ).toHaveTextContent("Für 1 Spiel werden Erklärer gesucht");
  });

  it("is hidden at 0", () => {
    renderView(0);

    expect(
      screen.queryByRole("link", { name: /Erklärer gesucht/ }),
    ).not.toBeInTheDocument();
  });
});

describe("DashboardView — unbestätigte Schichten (#682)", () => {
  it("shows a card with the count badge linking to /helfer", () => {
    renderView(0, 2);

    const link = screen.getByRole("link", { name: /bestätigt werden/ });
    expect(link).toHaveAttribute("href", "/helfer");
    expect(link).toHaveTextContent("2");
  });

  it("is hidden at 0", () => {
    renderView(0, 0);

    expect(screen.queryByText(/bestätigt werden/)).not.toBeInTheDocument();
  });
});

describe("DashboardView — Offene Vorgänge (#855)", () => {
  function renderOpen(
    isAusgetreten = false,
    handovers = 1,
    extra: Partial<{
      holding: object;
      disputes: React.ComponentProps<typeof DashboardView>["disputes"];
    }> = {},
  ) {
    return render(
      <DashboardView
        user={{ name: "Lea" } as never}
        meepleId="m-1"
        internalNews={[]}
        privateCollection={privateCollection}
        ownLoansCount={0}
        ownUnitContentsCount={0}
        unconfirmedHoldings={Array.from({ length: handovers }, (_, i) => ({
          id: `h-${i}`,
          gameTitle: `Spiel ${i}`,
          boardGameSlug: `spiel-${i}`,
          imageUrl: null,
          ...extra.holding,
        }))}
        disputes={extra.disputes ?? []}
        ownOpenLfgCount={0}
        upcomingShiftCount={0}
        wishlistLfgCount={0}
        importantLinks={[]}
        canManageLinks={false}
        resignationNotice={null}
        isAusgetreten={isAusgetreten}
        openHelperRequestEvent={null}
        wantedExplainerGamesCount={0}
        unconfirmedShiftCount={0}
      />,
    );
  }

  it("sits closed above the stat tiles and shows the total count", () => {
    renderOpen(false, 3);

    const trigger = screen.getByRole("button", { name: /Offene Vorgänge/ });
    expect(trigger).toHaveTextContent("3");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(
      trigger.compareDocumentPosition(screen.getByText("Eigene Ausleihen")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("reveals the entries when opened", () => {
    renderOpen();

    fireEvent.click(screen.getByRole("button", { name: /Offene Vorgänge/ }));

    expect(screen.getByText(/Spiel 0/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Spiel 0 in der Ludothek öffnen" }),
    ).toHaveAttribute("href", "/ludothek/spiel-0");
  });

  it("names who booked a handover and when (#958)", () => {
    renderOpen(false, 1, {
      holding: {
        bookedBy: { name: "Anna Beispiel", contact: null },
        bookedAt: new Date("2026-12-02T10:15:00"),
      },
    });

    fireEvent.click(screen.getByRole("button", { name: /Offene Vorgänge/ }));

    expect(screen.getByText(/Gebucht von/).parentElement).toHaveTextContent(
      "Gebucht von Anna Beispiel am 02.12.26, 10:15",
    );
  });

  it("shows no booking line without booker data", () => {
    renderOpen();

    fireEvent.click(screen.getByRole("button", { name: /Offene Vorgänge/ }));

    expect(screen.queryByText(/Gebucht von/)).not.toBeInTheDocument();
  });

  it("shows when a rejected handover was refused (#958)", () => {
    renderOpen(false, 0, {
      disputes: [
        {
          id: "d-1",
          gameTitle: "Azul",
          boardGameSlug: "azul",
          imageUrl: null,
          rejectedByName: "Ben",
          rejectedAt: new Date("2026-12-01T18:30:00"),
        },
      ],
    });

    fireEvent.click(screen.getByRole("button", { name: /Offene Vorgänge/ }));

    expect(screen.getByText(/Ben hat den Erhalt/)).toHaveTextContent(
      "Ben hat den Erhalt am 01.12.26, 18:30 abgelehnt",
    );
  });

  it.each([
    ["nothing is open", false, 0],
    ["the member has left", true, 1],
  ])("is hidden when %s", (_label, isAusgetreten, handovers) => {
    renderOpen(isAusgetreten, handovers);

    expect(
      screen.queryByRole("button", { name: /Offene Vorgänge/ }),
    ).not.toBeInTheDocument();
  });
});

describe("DashboardView — Gesuche zur Wunschliste (#926)", () => {
  it("shows the count tile linking to /lfg", () => {
    renderView(0, 0, 2);

    const link = screen.getByRole("link", {
      name: /Gesuche zu deiner Wunschliste/,
    });
    expect(link).toHaveTextContent("2");
    expect(link).toHaveAttribute("href", "/lfg");
  });

  it("hides the tile at zero", () => {
    renderView(0, 0, 0);

    expect(
      screen.queryByText("Gesuche zu deiner Wunschliste"),
    ).not.toBeInTheDocument();
  });
});

describe("DashboardView — entschlackt (#925)", () => {
  const post = {
    slug: "a",
    title: "Hallo intern",
    excerpt: "Kurz",
    date: "2026-12-01",
  } as never;

  it("has neither the Marktplatz tile nor the Interner Kalender card", () => {
    renderView(0);

    expect(screen.queryByText("Marktplatz-Angebote")).toBeNull();
    expect(screen.queryByText("Interner Kalender")).toBeNull();
    expect(screen.queryByRole("link", { name: /Vereinskalender/ })).toBeNull();
  });

  it("hides the Interner Newsroom without published internal posts", () => {
    renderView(0);

    expect(screen.queryByText("Interner Newsroom")).toBeNull();
    expect(screen.queryByText("Keine internen Beiträge.")).toBeNull();
  });

  it("shows the Interner Newsroom with at least one post", () => {
    renderView(0, 0, 0, [post]);

    expect(screen.getByText("Interner Newsroom")).toBeInTheDocument();
    expect(screen.getByText("Hallo intern")).toBeInTheDocument();
  });
});
