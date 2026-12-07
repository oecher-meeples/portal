import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

vi.mock(
  "@/lib/ludothek/loan-hint-actions",
  () => import("@/lib/__mocks__/loan-hint-actions"),
);
vi.mock("@/components/ui/code-scanner", () => ({
  CodeScanner: ({ autoStart }: { autoStart?: boolean }) => (
    <div data-autostart={String(Boolean(autoStart))}>camera</div>
  ),
}));
vi.mock("@/components/widgets/game-holding/game-holding-panel", () => ({
  GameHoldingPanel: ({ gameCopyId }: { gameCopyId: string }) => (
    <div>game-panel-{gameCopyId}</div>
  ),
}));
vi.mock("@/components/widgets/game-copy-check/pruefbogen-panel", () => ({
  PruefbogenPanel: () => null,
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

vi.mock("@/lib/ludothek/game-copies", () => ({
  requestCompletenessCheck: vi.fn(),
  markUnitForCompletenessCheck: vi.fn(),
}));

const scanResolveCodeMock = vi.fn();
const scanEinlagernUnitMock = vi.fn();
vi.mock("@/lib/ludothek/holding-actions", () => ({
  scanResolveCode: (raw: string) => scanResolveCodeMock(raw),
  scanListUnits: async () => [UNIT_A, UNIT_B],
  scanListMeeples: async () => [],
  scanEinlagernUnit: (...args: unknown[]) => scanEinlagernUnitMock(...args),
}));
const scanTransferGameMock = vi.fn();
const scanReceiveGameMock = vi.fn();
const scanPickCopyMock = vi.fn();
vi.mock("@/lib/ludothek/scanner-actions", () => ({
  scanTransferGame: (gameCopyId: string, target: { unitId: string }) =>
    scanTransferGameMock(gameCopyId, target),
  scanReceiveGame: (...args: unknown[]) => scanReceiveGameMock(...args),
  scanPickCopy: (...args: unknown[]) => scanPickCopyMock(...args),
  scanValidateTarget: vi.fn(),
}));

function placed(outcome: string) {
  return {
    success: true,
    value: { outcome, confirmed: true, title: "Catan", inventoryNumber: null },
  };
}

const { ScanView } = await import("./scan-view");

function scan(raw: string) {
  fireEvent.change(screen.getByLabelText("Manuelle Eingabe"), {
    target: { value: raw },
  });
  fireEvent.click(screen.getByRole("button", { name: "Suchen" }));
}

function enterEinlagernMode(unit: { id: string; code: string; label: string }) {
  scanResolveCodeMock.mockResolvedValueOnce({
    kind: "unit",
    unit,
    contents: [],
  });
  scan(unit.code);
  return screen.findByRole("button", {
    name: `Serienmodus: Einlagern in ${unit.code}`,
  });
}

const unit = (id: string, code: string, label: string) => ({
  ...{ id, code, label, acceptsGames: true },
});
const UNIT_A = unit("unit-a", "OM-BOX-0001", "Kiste A");
const UNIT_B = unit("unit-b", "OM-BOX-0002", "Kiste B");

const GAME_1 = {
  id: "copy-1",
  condition: null,
  boardGame: { title: "Catan", slug: "catan" },
  needsCompletenessCheck: false,
};
const GAME_2 = {
  id: "copy-2",
  condition: "leicht bespielt",
  boardGame: { title: "Catan", slug: "catan" },
  needsCompletenessCheck: false,
};

const TARGET_CHIP = (code: string) => (_: string, node: Element | null) =>
  node?.tagName === "SPAN" &&
  Boolean(
    node.textContent?.startsWith("Ziel:") && node.textContent.includes(code),
  );

/** „Kiste füllen" über den Button an der Einheit (#539, löst die frühere
 * Einlagern-Serie ab). */
async function fillUnitA() {
  render(<ScanView canManageGames={false} initialMode="einzel" />);
  fireEvent.click(await enterEinlagernMode(UNIT_A));
  expect(window.location.search).toBe("?modus=uebergeben&ziel=unit-a");
  expect(await screen.findByText(TARGET_CHIP(UNIT_A.code))).toBeInTheDocument();
}

describe("ScanView — Einlagern-Serie geht in Übergeben auf (#539)", () => {
  it("fills a box: every scanned game goes into the target unit", async () => {
    await fillUnitA();
    scanResolveCodeMock.mockResolvedValueOnce({
      kind: "games",
      games: [GAME_1],
    });
    scanTransferGameMock.mockResolvedValue(placed("return-to-unit"));

    scan("4001504311892");

    expect(
      await screen.findByText("Catan – zurückgelegt → Kiste A (OM-BOX-0001)"),
    ).toBeInTheDocument();
    expect(scanTransferGameMock).toHaveBeenCalledWith("copy-1", {
      kind: "unit",
      unitId: "unit-a",
    });
  });

  it("asks for the copy of an ambiguous EAN instead of placing every copy", async () => {
    await fillUnitA();
    scanResolveCodeMock.mockResolvedValueOnce({
      kind: "games",
      games: [GAME_1, GAME_2],
    });
    scanPickCopyMock.mockResolvedValueOnce(null);
    scanTransferGameMock.mockResolvedValue(placed("relocate"));

    scan("4001504311892");
    fireEvent.click(await screen.findByText("Catan (leicht bespielt)"));

    expect(
      await screen.findByText(
        "Catan (leicht bespielt) – umgelagert → Kiste A (OM-BOX-0001)",
      ),
    ).toBeInTheDocument();
    expect(scanTransferGameMock).toHaveBeenCalledTimes(1);
    expect(scanTransferGameMock).toHaveBeenCalledWith("copy-2", {
      kind: "unit",
      unitId: "unit-a",
    });
  });

  it("puts a box into the target box after asking (Kiste in Kiste)", async () => {
    await fillUnitA();
    scanResolveCodeMock.mockResolvedValueOnce({
      kind: "unit",
      unit: UNIT_B,
      contents: [],
    });
    scanEinlagernUnitMock.mockResolvedValue({ success: true });

    scan(UNIT_B.code);
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Kiste B (OM-BOX-0002) in Kiste A (OM-BOX-0001) hineinlagern",
      }),
    );

    expect(scanEinlagernUnitMock).toHaveBeenCalledWith("unit-b", {
      parentUnitId: "unit-a",
    });
    expect(
      await screen.findByText(
        "Kiste B (OM-BOX-0002) → Kiste A (OM-BOX-0001) hineingelagert",
      ),
    ).toBeInTheDocument();
  });

  it("switches the target box only after asking", async () => {
    await fillUnitA();
    scanResolveCodeMock.mockResolvedValueOnce({
      kind: "unit",
      unit: UNIT_B,
      contents: [],
    });

    scan(UNIT_B.code);
    fireEvent.click(
      await screen.findByRole("button", { name: "Ziel wechseln" }),
    );

    expect(
      await screen.findByText(TARGET_CHIP(UNIT_B.code)),
    ).toBeInTheDocument();
    expect(scanEinlagernUnitMock).not.toHaveBeenCalled();
  });

  it("only hints when the target box itself is scanned again", async () => {
    await fillUnitA();
    scanResolveCodeMock.mockResolvedValueOnce({
      kind: "unit",
      unit: UNIT_A,
      contents: [],
    });

    scan(UNIT_A.code);

    expect(
      await screen.findByText("Das ist bereits das Ziel."),
    ).toBeInTheDocument();
  });

  it("logs a hint when the game already lies in the target box", async () => {
    await fillUnitA();
    scanResolveCodeMock.mockResolvedValueOnce({
      kind: "games",
      games: [GAME_1],
    });
    scanTransferGameMock.mockResolvedValue(placed("already-there"));

    scan("4001504311892");

    expect(
      await screen.findByText("Catan – liegt schon dort"),
    ).toBeInTheDocument();
  });
});

describe("ScanView — Ergebnis statt Kamera im Einzel-Scan (#573)", () => {
  it("hides the camera after a scan and brings it back via 'Nächster Scan'", async () => {
    render(<ScanView canManageGames={false} initialMode="einzel" />);
    expect(screen.getByText("camera")).toBeInTheDocument();

    scanResolveCodeMock.mockResolvedValueOnce({
      kind: "games",
      games: [GAME_1],
    });
    scan("4001504311892");

    expect(await screen.findByText("game-panel-copy-1")).toBeInTheDocument();
    expect(screen.queryByText("camera")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Nächster Scan" }));
    expect(screen.getByText("camera")).toBeInTheDocument();
    expect(screen.getByText("game-panel-copy-1")).toBeInTheDocument();
  });

  it("readies the input and autostarts via Nächster Scan (#1080)", async () => {
    render(<ScanView canManageGames={false} initialMode="einzel" />);
    const camera = () => screen.getByText("camera");
    expect(camera()).toHaveAttribute("data-autostart", "false");

    scanResolveCodeMock.mockResolvedValueOnce({ kind: "unknown", raw: "x" });
    scan("x");
    const input = screen.getByLabelText("Manuelle Eingabe");
    expect(input).toHaveValue("");
    expect(input).toHaveFocus();

    fireEvent.click(
      await screen.findByRole("button", { name: "Nächster Scan" }),
    );
    expect(camera()).toHaveAttribute("data-autostart", "true");
  });

  it("keeps the camera running in series modes", async () => {
    render(<ScanView canManageGames={false} initialMode="erhalten" />);
    scanResolveCodeMock.mockResolvedValueOnce({ kind: "unknown", raw: "x" });
    scan("x");

    await screen.findAllByText(/x/);
    expect(screen.getByText("camera")).toBeInTheDocument();
  });
});

describe("ScanView — Zuletzt gescannt im Einzel-Scan (#574)", () => {
  const recentList = () =>
    screen
      .getByText("Zuletzt gescannt")
      .closest("[data-slot=card]")!
      .querySelectorAll("li button");

  it("logs the resolved name with short ID and re-shows a result on click", async () => {
    render(<ScanView canManageGames={false} initialMode="einzel" />);
    scanResolveCodeMock.mockResolvedValue({
      kind: "unit",
      unit: UNIT_A,
      contents: [],
    });
    scan("https://short.oecher-meeples.org/id/box-0001");

    const entry = await screen.findByRole("button", {
      name: "Kiste A · box-0001",
    });
    fireEvent.click(entry);

    expect(scanResolveCodeMock).toHaveBeenLastCalledWith(
      "https://short.oecher-meeples.org/id/box-0001",
    );
  });

  it("moves a re-scanned code to the top instead of duplicating it", async () => {
    render(<ScanView canManageGames={false} initialMode="einzel" />);
    scanResolveCodeMock.mockImplementation(async (raw: string) => ({
      kind: "unknown",
      raw,
    }));

    scan("111");
    await screen.findByRole("button", { name: "111" });
    scan("222");
    await screen.findByRole("button", { name: "222" });
    scan("111");

    await vi.waitFor(() =>
      expect(
        Array.from(recentList()).map((button) => button.textContent),
      ).toEqual(["111", "222"]),
    );
  });

  it("drops entries older than 24 h when the page loads", async () => {
    localStorage.setItem(
      "scan-log:single",
      JSON.stringify([
        { key: "a", at: Date.now() - 1000, raw: "1", label: "Frisch" },
        {
          key: "b",
          at: Date.now() - 25 * 60 * 60 * 1000,
          raw: "2",
          label: "Gestern",
        },
      ]),
    );
    render(<ScanView canManageGames={false} initialMode="einzel" />);

    expect(await screen.findByText("Frisch")).toBeInTheDocument();
    expect(screen.queryByText("Gestern")).not.toBeInTheDocument();
  });

  it("no longer shows the page-wide raw 'Zuletzt gescannt:' line", async () => {
    render(<ScanView canManageGames={false} initialMode="erhalten" />);
    scanResolveCodeMock.mockResolvedValueOnce({ kind: "unknown", raw: "x" });
    scan("x");

    await screen.findByText("Nicht im Bestand: x");
    expect(screen.queryByText(/Zuletzt gescannt:/)).not.toBeInTheDocument();
  });
});

describe("ScanView — unbekannter EAN (Regression)", () => {
  it("shows the existing 'not in stock' message", async () => {
    render(<ScanView canManageGames={false} initialMode="einzel" />);

    scanResolveCodeMock.mockResolvedValueOnce({
      kind: "unknown",
      raw: "0000000000000",
    });
    scan("0000000000000");

    expect(await screen.findByText("Nicht im Bestand")).toBeInTheDocument();
  });
});

describe("ScanView — Moduswahl (#538)", () => {
  const modeLabels = () =>
    screen
      .getAllByRole("button")
      .map((button) => button.textContent)
      .filter((label) =>
        [
          "Erhalten",
          "Übergeben",
          "Einzel-Scan",
          "Kontrolle anfordern",
          "Kontrollieren",
        ].includes(label ?? ""),
      );

  it("offers the Kontroll-Modi only with games:manage", () => {
    render(<ScanView canManageGames={false} initialMode="einzel" />);
    expect(modeLabels()).toEqual(["Einzel-Scan", "Erhalten", "Übergeben"]);
    cleanup();

    render(<ScanView canManageGames initialMode="einzel" />);
    expect(modeLabels()).toEqual([
      "Einzel-Scan",
      "Erhalten",
      "Übergeben",
      "Kontrollieren",
      "Kontrolle anfordern",
    ]);
  });

  it("starts in the mode from the URL and writes a mode change back", () => {
    window.history.replaceState(null, "", "/scan?modus=erhalten");
    render(<ScanView canManageGames={false} initialMode="erhalten" />);
    expect(screen.getByText("0 Spiele erhalten")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Einzel-Scan" }));

    expect(window.location.search).toBe("");
    expect(screen.getByText("Noch nichts gescannt.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Erhalten" }));
    expect(window.location.search).toBe("?modus=erhalten");
  });

  it("routes scans to the active mode", async () => {
    render(<ScanView canManageGames={false} initialMode="erhalten" />);
    scanResolveCodeMock.mockResolvedValueOnce({
      kind: "games",
      games: [{ ...GAME_1, inventoryNumber: 7 }],
    });
    scanReceiveGameMock.mockResolvedValue({
      success: true,
      value: {
        gameCopyId: "copy-1",
        outcome: "borrow",
        confirmed: true,
        title: "Catan",
        inventoryNumber: 7,
        boardGameSlug: "catan",
      },
    });

    fireEvent.click(screen.getByRole("radio", { name: /Zum Ausleihen/ }));
    scan("inv-7");

    expect(
      await screen.findByText("Catan (inv-7) – ausgeliehen"),
    ).toBeInTheDocument();
    expect(scanReceiveGameMock).toHaveBeenCalledWith("copy-1", "loan");
  });
});

describe("ScanView — Seitenkopf im Container (#928)", () => {
  it("renders the header inside the page container, hidden in focus mode", () => {
    const { container } = render(
      <ScanView
        canManageGames={false}
        initialMode="einzel"
        header={<h1>Scanner</h1>}
      />,
    );

    const heading = screen.getByRole("heading", { name: "Scanner" });
    // Gleicher zentrierter Container wie der übrige Inhalt (`mx-auto`).
    expect(heading.closest(".mx-auto")).toBe(container.firstElementChild);
    expect(heading.parentElement).toHaveClass("focus-mode:hidden");
  });

  it("renders no header wrapper without a header", () => {
    const { container } = render(
      <ScanView canManageGames={false} initialMode="einzel" />,
    );

    expect(container.innerHTML).not.toContain("focus-mode:hidden");
  });
});
