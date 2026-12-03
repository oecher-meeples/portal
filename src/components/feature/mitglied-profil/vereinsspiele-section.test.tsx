import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { VereinsspieleSection } from "@/components/feature/mitglied-profil/vereinsspiele-section";

const receiveDialogMock = vi.fn();
const giveToMeepleDialogMock = vi.fn();

vi.mock("@/components/widgets/game-holding/holding-mini-dialogs", () => ({
  GiveToMeepleDialog: (props: { triggerVariant?: string }) => {
    giveToMeepleDialogMock(props);
    return <button>Weitergeben</button>;
  },
  ReceiveGameDialog: (props: { triggerVariant?: string }) => {
    receiveDialogMock(props);
    return <button>Erhalten</button>;
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("VereinsspieleSection (#383)", () => {
  const HOLDING = {
    holdingId: "holding-1",
    note: null,
    recordedBy: null,
    gameCopyId: "copy-1",
    boardGameId: "bg-1",
    boardGameTitle: "Ark Nova",
    boardGameSlug: "ark-nova",
    boardGameImageUrl: null,
    startedAt: new Date("2026-08-01"),
    locationChain: "",
    condition: null,
    ruleBookLanguages: [],
    inventoryNumber: null,
    isUnconfirmed: false,
  };

  it("renders nothing without active holdings", () => {
    const { container } = render(
      <VereinsspieleSection holdings={[]} viewerIsSubject={false} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("lists active holdings with quick actions", () => {
    render(
      <VereinsspieleSection holdings={[HOLDING]} viewerIsSubject={false} />,
    );

    expect(screen.getByText("Ark Nova")).toBeInTheDocument();
    expect(screen.getByText("Weitergeben")).toBeInTheDocument();
    expect(screen.getByText("Erhalten")).toBeInTheDocument();
  });

  it("offers no Erhalten on my own confirmed copy (#852)", () => {
    render(
      <VereinsspieleSection holdings={[HOLDING]} viewerIsSubject={true} />,
    );

    expect(screen.queryByText("Erhalten")).not.toBeInTheDocument();
  });

  it("offers Erhalten on my own unconfirmed copy (#852)", () => {
    render(
      <VereinsspieleSection
        holdings={[{ ...HOLDING, isUnconfirmed: true }]}
        viewerIsSubject={true}
      />,
    );

    expect(screen.getByText("Erhalten")).toBeInTheDocument();
  });

  // #455: freistehend im Profil braucht der Trigger sichtbare Button-Optik
  // statt des ghost-Defaults, der zum Dropdown-Menü-Kontext gehört.
  it("gives both trigger buttons a visible button style", () => {
    render(
      <VereinsspieleSection holdings={[HOLDING]} viewerIsSubject={false} />,
    );

    expect(receiveDialogMock).toHaveBeenCalledWith(
      expect.objectContaining({ triggerVariant: "outline" }),
    );
    expect(giveToMeepleDialogMock).toHaveBeenCalledWith(
      expect.objectContaining({ triggerVariant: "outline" }),
    );
  });

  // #456: unbestätigte Weitergabe war im Profil bislang nicht sichtbar.
  it("shows '(Unbestätigt)' behind the title for an unconfirmed holding", () => {
    render(
      <VereinsspieleSection
        holdings={[{ ...HOLDING, isUnconfirmed: true }]}
        viewerIsSubject={false}
      />,
    );

    expect(screen.getByText("(Unbestätigt)")).toBeInTheDocument();
  });

  it("does not show '(Unbestätigt)' for a confirmed holding", () => {
    render(
      <VereinsspieleSection holdings={[HOLDING]} viewerIsSubject={false} />,
    );

    expect(screen.queryByText("(Unbestätigt)")).not.toBeInTheDocument();
  });

  // #457: Titel war reiner Text, Inv.-Nr. fehlte kommentarlos ganz.
  it("links the title to the game's detail page", () => {
    render(
      <VereinsspieleSection holdings={[HOLDING]} viewerIsSubject={false} />,
    );

    expect(screen.getByRole("link", { name: "Ark Nova" })).toHaveAttribute(
      "href",
      "/ludothek/ark-nova",
    );
  });

  it("shows a labelled inventory number when present", () => {
    render(
      <VereinsspieleSection
        holdings={[{ ...HOLDING, inventoryNumber: 42 }]}
        viewerIsSubject={false}
      />,
    );

    expect(screen.getByText(/Inv\.-Nr\.: 42/)).toBeInTheDocument();
  });

  it("shows a placeholder instead of omitting the inventory number", () => {
    render(
      <VereinsspieleSection holdings={[HOLDING]} viewerIsSubject={false} />,
    );

    expect(screen.getByText(/Inv\.-Nr\.: —/)).toBeInTheDocument();
  });
});
