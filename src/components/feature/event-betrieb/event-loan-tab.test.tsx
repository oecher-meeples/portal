import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";

vi.mock("@/lib/ludothek/game-copy-check-actions", () => ({}));
vi.mock(
  "@/lib/events/event-return-actions",
  () => import("@/lib/__mocks__/event-return-actions"),
);
vi.mock(
  "@/lib/ludothek/loan-hint-actions",
  () => import("@/lib/__mocks__/loan-hint-actions"),
);
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: unknown;
  }) => (
    <a href={href} {...rest}>
      {children as never}
    </a>
  ),
}));
vi.mock("@/components/ui/code-scanner", () => ({
  CodeScanner: ({ onDetected }: { onDetected: (text: string) => void }) => (
    <button onClick={() => onDetected("inv-4")}>scan-inv-4</button>
  ),
}));

const resolveMock = vi.fn();
const issueMock = vi.fn();
const returnMock = vi.fn();
const candidatesMock = vi.fn();
const openLoansMock = vi.fn();
const noticeMock = vi.fn();
vi.mock("@/lib/events/event-loan-actions", () => ({
  resolveEventLoanCodeAction: (...a: unknown[]) => resolveMock(...a),
  eventLoanNoticeAction: (...a: unknown[]) => noticeMock(...a),
  issueEventLoanAction: (...a: unknown[]) => issueMock(...a),
  returnEventLoanAction: (...a: unknown[]) => returnMock(...a),
  findIssueCandidatesAction: (...a: unknown[]) => candidatesMock(...a),
  findOpenLoansForTitleAction: (...a: unknown[]) => openLoansMock(...a),
  moveDirectEventGamesToUnsortiertAction: vi.fn(),
}));

const { EventLoanTab } = await import("./event-loan-tab");
const { EventMovementMenu, buildRelocateConfirm } =
  await import("./event-movement-menu");

const TITLE = { id: "bg-1", title: "Catan", imageUrl: null };

const NO_WARNING = {
  title: "Catan",
  appRequired: null,
  reports: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  noticeMock.mockResolvedValue({ success: true, value: NO_WARNING });
});
afterEach(cleanup);

describe("EventLoanTab (#721)", () => {
  it("is locked without a running event", () => {
    render(<EventLoanTab eventId={null} titleOptions={[]} />);

    expect(screen.getByText(/Verleih nur während des Events/)).toBeTruthy();
    expect(screen.queryByText("scan-inv-4")).toBeNull();
  });

  it("issues a scanned copy and confirms with the title", async () => {
    resolveMock.mockResolvedValue({
      success: true,
      value: { kind: "copy", gameCopyId: "c1", boardGameId: "bg-1" },
    });
    issueMock.mockResolvedValue({ success: true, title: TITLE });
    render(<EventLoanTab eventId="event-1" titleOptions={[]} />);

    await act(async () => screen.getByText("scan-inv-4").click());

    expect(issueMock).toHaveBeenCalledWith(
      "event-1",
      { gameCopyId: "c1" },
      undefined,
    );
    expect(await screen.findByText(/Catan herausgegeben/)).toBeTruthy();
  });

  it("returns a scanned private copy in return mode", async () => {
    resolveMock.mockResolvedValue({
      success: true,
      value: { kind: "private", privateEntryId: "e1", boardGameId: "bg-1" },
    });
    returnMock.mockResolvedValue({ success: true, title: TITLE });
    render(<EventLoanTab eventId="event-1" titleOptions={[]} />);

    await act(async () => screen.getByText("Zurücknehmen").click());
    await act(async () => screen.getByText("scan-inv-4").click());

    expect(returnMock).toHaveBeenCalledWith("event-1", {
      privateEntryId: "e1",
    });
    // Sofort gebucht, danach der Rückgabe-Dialog (#1079).
    expect(
      await screen.findByRole("button", { name: "Wieder ausgeben" }),
    ).toBeTruthy();
    expect(screen.getByText(/Catan zurückgenommen./)).toBeTruthy();
  });

  it("shows a conflict dialog when the copy is already on loan", async () => {
    resolveMock.mockResolvedValue({
      success: true,
      value: { kind: "copy", gameCopyId: "c1", boardGameId: "bg-1" },
    });
    issueMock.mockResolvedValue({
      conflict: { loanId: "l1", issuedAt: new Date(), issuedByName: "Lea" },
      boardGameId: "bg-1",
    });
    render(<EventLoanTab eventId="event-1" titleOptions={[]} />);

    await act(async () => screen.getByText("scan-inv-4").click());

    expect(
      await screen.findByText("Exemplar ist bereits verliehen"),
    ).toBeTruthy();
    expect(screen.getByText("Privates Spiel ausgeben")).toBeTruthy();
  });

  it("opens the candidate picker for a title code", async () => {
    resolveMock.mockResolvedValue({
      success: true,
      value: { kind: "title", boardGameId: "bg-1" },
    });
    candidatesMock.mockResolvedValue({
      success: true,
      value: [{ kind: "club", gameCopyId: "c1", inventoryNumber: 4 }],
    });
    render(<EventLoanTab eventId="event-1" titleOptions={[]} />);

    await act(async () => screen.getByText("scan-inv-4").click());

    expect(await screen.findByText("Verein #4")).toBeTruthy();
  });

  it("opens the open-loans picker when returning by title", async () => {
    resolveMock.mockResolvedValue({
      success: true,
      value: { kind: "title", boardGameId: "bg-1" },
    });
    openLoansMock.mockResolvedValue({
      success: true,
      value: [
        {
          loanId: "l1",
          issuedAt: new Date(),
          target: { kind: "club", gameCopyId: "c1", inventoryNumber: 4 },
        },
      ],
    });
    render(<EventLoanTab eventId="event-1" titleOptions={[]} />);

    await act(async () => screen.getByText("Zurücknehmen").click());
    await act(async () => screen.getByText("scan-inv-4").click());

    expect(
      await screen.findByText("Welches Exemplar kommt zurück?"),
    ).toBeTruthy();
  });

  it("reports an unrecognised manual code", async () => {
    resolveMock.mockResolvedValue({
      success: true,
      value: { kind: "unknown" },
    });
    render(<EventLoanTab eventId="event-1" titleOptions={[]} />);

    fireEvent.change(screen.getByLabelText("Code oder Nummer"), {
      target: { value: "xyz" },
    });
    await act(async () => screen.getByRole("button", { name: "OK" }).click());

    expect(
      await screen.findByText("Code „xyz“ wurde nicht erkannt."),
    ).toBeTruthy();
  });
});

describe("EventLoanTab Hinweise vor der Buchung (#1037)", () => {
  const WARNING = {
    title: "Catan",
    appRequired: { message: "App vorher laden." },
    reports: [
      {
        checkedAt: new Date("2026-11-01T10:00:00Z"),
        result: "INCOMPLETE",
        note: "1 Würfel fehlt",
        fullyChecked: false,
      },
    ],
  };

  async function scanWithWarning() {
    resolveMock.mockResolvedValue({
      success: true,
      value: { kind: "copy", gameCopyId: "c1", boardGameId: "bg-1" },
    });
    noticeMock.mockResolvedValue({ success: true, value: WARNING });
    issueMock.mockResolvedValue({ success: true, title: TITLE });
    render(<EventLoanTab eventId="event-1" titleOptions={[]} />);
    await act(async () => screen.getByText("scan-inv-4").click());
  }

  it("shows the hints and books nothing before OK", async () => {
    await scanWithWarning();

    expect(await screen.findByText("App erforderlich")).toBeTruthy();
    expect(screen.getByText("App vorher laden.")).toBeTruthy();
    expect(screen.getByText("1 Würfel fehlt")).toBeTruthy();
    expect(issueMock).not.toHaveBeenCalled();
  });

  it("books after OK", async () => {
    await scanWithWarning();

    await act(async () =>
      screen.getAllByRole("button", { name: "OK" }).at(-1)!.click(),
    );

    expect(issueMock).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Catan herausgegeben/)).toBeTruthy();
  });

  it("books nothing after Abbrechen", async () => {
    await scanWithWarning();

    await act(async () =>
      screen.getByRole("button", { name: "Abbrechen" }).click(),
    );

    expect(issueMock).not.toHaveBeenCalled();
    expect(screen.queryByText("App erforderlich")).toBeNull();
  });

  it("cannot be dismissed with Escape", async () => {
    await scanWithWarning();

    await act(async () => {
      fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    });

    expect(screen.getByText("App erforderlich")).toBeTruthy();
    expect(issueMock).not.toHaveBeenCalled();
  });
});

describe("EventMovementMenu (#718, #1037)", () => {
  const movement = {
    eventId: "event-1",
    eventTitle: "Spieletag",
    eventUnitId: "unit-event",
    unsortiertUnitId: "unit-uns",
    movableCount: 3,
    skippedOnLoan: [],
  };

  async function openMenu(overrides: Partial<typeof movement> = {}) {
    render(<EventMovementMenu movement={{ ...movement, ...overrides }} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Spiele bewegen" }));
    });
  }

  it("links to the scanner transfer mode with the target preset", async () => {
    await openMenu();

    expect(
      screen.getByRole("menuitem", { name: "Spiele zum Event bringen" }),
    ).toHaveProperty(
      "href",
      expect.stringContaining("/scan?modus=uebergeben&ziel=unit-event"),
    );
    expect(
      screen.getByRole("menuitem", { name: "Spiele ins Lager bringen" }),
    ).toHaveProperty("href", expect.stringContaining("ziel=unit-uns"));
  });

  it("disables the bulk entry when nothing can be moved", async () => {
    await openMenu({ movableCount: 0 });

    expect(
      screen
        .getByRole("menuitem", {
          name: "Alle Event-Spiele direkt in Unsortiert umlagern",
        })
        .getAttribute("aria-disabled"),
    ).toBe("true");
  });

  it("renders nothing without a movement target", () => {
    const { container } = render(<EventMovementMenu movement={null} />);
    expect(container.firstChild).toBeNull();
  });

  it("warns about games still on loan in the confirmation", () => {
    expect(
      buildRelocateConfirm({
        movableCount: 2,
        skippedOnLoan: [{ gameCopyId: "c1", title: "Azul" }],
      }),
    ).toBe(
      "1 Spiele sind noch an Gäste verliehen und werden nicht umgelagert: Azul.\n\n2 Spiele direkt in Unsortiert umlagern?",
    );
    expect(buildRelocateConfirm({ movableCount: 4, skippedOnLoan: [] })).toBe(
      "4 Spiele direkt in Unsortiert umlagern?",
    );
  });
});
