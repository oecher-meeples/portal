import "@testing-library/jest-dom/vitest";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import type { ScanModeHandle } from "./use-scan-series";

vi.mock(
  "@/lib/ludothek/loan-hint-actions",
  () => import("@/lib/__mocks__/loan-hint-actions"),
);
const resolveMock = vi.fn();
vi.mock("@/lib/ludothek/holding-actions", () => ({
  scanResolveCode: (raw: string) => resolveMock(raw),
  scanListUnits: async () => [
    {
      id: "unit-k1",
      code: "OM-BOX-0001",
      label: "Kiste 1",
      acceptsGames: true,
    },
  ],
  scanListMeeples: async () => [{ id: "meeple-b", displayName: "Bea" }],
  scanEinlagernUnit: vi.fn(),
}));
const transferMock = vi.fn();
const validateMock = vi.fn();
vi.mock("@/lib/ludothek/scanner-actions", () => ({
  scanTransferGame: (...args: unknown[]) => transferMock(...args),
  scanValidateTarget: (id: string) => validateMock(id),
  scanPickCopy: vi.fn(),
}));
// Comboboxen als schlichte Buttons: wählt die erste Option.
vi.mock("@/components/entities/meeple-combobox", () => ({
  MeepleCombobox: (props: {
    options: { id: string }[];
    onValueChange: (id: string) => void;
  }) => (
    <button
      type="button"
      onClick={() => props.onValueChange(props.options[0].id)}
    >
      Person wählen
    </button>
  ),
}));
vi.mock("@/components/ui/id-combobox", () => ({
  IdCombobox: (props: {
    options: { id: string }[];
    onValueChange: (id: string) => void;
  }) => (
    <button
      type="button"
      onClick={() => props.onValueChange(props.options[0].id)}
    >
      Einheit wählen
    </button>
  ),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

const { TransferSeries } = await import("./transfer-series");

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});

const GAME = {
  id: "copy-1",
  inventoryNumber: 4,
  condition: null,
  needsCompletenessCheck: false,
  boardGame: { title: "Azul", slug: "azul" },
};
const BEA_QR = {
  kind: "meeple",
  meeple: { id: "meeple-b", displayName: "Bea" },
};

function setup() {
  const ref = createRef<ScanModeHandle>();
  render(<TransferSeries ref={ref} />);
  return (raw: string) => act(() => ref.current!.handleCode(raw));
}

function transferred(outcome: string, confirmed: boolean) {
  return { success: true, value: { outcome, confirmed } };
}

const press = (name: string) =>
  act(async () => screen.getByRole("button", { name }).click());
/** #852: die Wahl „Zum Ausleihen" / „Zur Weitergabe". */
const choose = (name: RegExp) =>
  act(async () => screen.getByRole("radio", { name }).click());

describe("TransferSeries — Zielphase (#539)", () => {
  it("asks for the target first when a game comes first", async () => {
    const scan = setup();
    resolveMock.mockResolvedValueOnce({ kind: "games", games: [GAME] });

    await scan("inv-4");

    expect(
      screen.getByText("Erst Ziel scannen oder wählen."),
    ).toBeInTheDocument();
    expect(transferMock).not.toHaveBeenCalled();
  });

  it("takes a scanned personal QR as confirmed target", async () => {
    const scan = setup();
    resolveMock
      .mockResolvedValueOnce(BEA_QR)
      .mockResolvedValueOnce({ kind: "games", games: [GAME] });
    validateMock.mockResolvedValue({ success: true });
    transferMock.mockResolvedValue(transferred("handover", true));

    await scan("meeple-b");
    await choose(/Zum Ausleihen/);
    await scan("inv-4");

    expect(validateMock).toHaveBeenCalledWith("meeple-b");
    expect(transferMock).toHaveBeenCalledWith("copy-1", {
      kind: "meeple",
      meepleId: "meeple-b",
      intent: "handover",
      viaTargetQrScan: true,
    });
    expect(
      screen.getByText("Azul (inv-4) – weitergegeben → Bea — bestätigt"),
    ).toBeInTheDocument();
  });

  it.each([
    "Ziel ungültig — an dich selbst kannst du nicht übergeben.",
    "Ziel ungültig — Diese Person ist ausgetreten und kann keine Spiele mehr annehmen.",
  ])("rejects an invalid target immediately: %s", async (message) => {
    const scan = setup();
    resolveMock.mockResolvedValueOnce(BEA_QR);
    validateMock.mockResolvedValue({ error: message });

    await scan("meeple-b");

    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.queryByText(/^Ziel:/)).not.toBeInTheDocument();
  });

  it("books a manually chosen person unconfirmed as Zur Weitergabe", async () => {
    const scan = setup();
    validateMock.mockResolvedValue({ success: true });
    transferMock.mockResolvedValue(transferred("return-to-person", false));
    resolveMock.mockResolvedValue({ kind: "games", games: [GAME] });

    await press("Ziel manuell wählen");
    await press("Person wählen");
    await choose(/Zur Weitergabe/);
    await scan("inv-4");

    expect(transferMock).toHaveBeenCalledWith("copy-1", {
      kind: "meeple",
      meepleId: "meeple-b",
      intent: "return",
      viaTargetQrScan: false,
    });
    expect(
      screen.getByText(
        "Azul (inv-4) – zurückgegeben → Bea — unbestätigt, wartet auf Bea",
      ),
    ).toBeInTheDocument();
  });

  it("offers a manual unit target and only shows the toggle for persons", async () => {
    setup();

    await press("Ziel manuell wählen");
    await press("Einheit wählen");

    expect(screen.getByText("Kiste 1 (OM-BOX-0001)")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });

  it("asks before switching from a person to a scanned unit", async () => {
    const scan = setup();
    resolveMock.mockResolvedValueOnce(BEA_QR).mockResolvedValueOnce({
      kind: "unit",
      unit: { id: "unit-k1", code: "OM-BOX-0001", label: "Kiste 1" },
      contents: [],
    });
    validateMock.mockResolvedValue({ success: true });

    await scan("meeple-b");
    await scan("OM-BOX-0001");

    expect(
      screen.getByRole("button", { name: "Ziel wechseln" }),
    ).toBeInTheDocument();
    // Einlagern gibt es nur bei Einheit in Einheit.
    expect(
      screen.queryByRole("button", { name: /hineinlagern/ }),
    ).not.toBeInTheDocument();

    await press("Abbrechen");
    expect(screen.getByText("Bea")).toBeInTheDocument();
  });
});

describe("TransferSeries — An Anonymen Meeple weitergeben (#540)", () => {
  const toggle = () =>
    screen.getByRole("switch", { name: "An Anonymer Meeple weitergeben" });
  const typeName = (value: string) =>
    fireEvent.change(screen.getByLabelText("Name der externen Person"), {
      target: { value },
    });

  it("keeps the toggle disabled while the name is empty", () => {
    setup();

    expect(toggle()).toHaveAttribute("aria-disabled", "true");
    typeName("   ");
    expect(toggle()).toHaveAttribute("aria-disabled", "true");
    typeName("Max (Gast)");
    expect(toggle()).not.toHaveAttribute("aria-disabled", "true");
  });

  it("hands scanned games to the Sammelkonto with the name, replacing a person target", async () => {
    const scan = setup();
    resolveMock
      .mockResolvedValueOnce(BEA_QR)
      .mockResolvedValueOnce({ kind: "games", games: [GAME] });
    validateMock.mockResolvedValue({ success: true });
    transferMock.mockResolvedValue(transferred("external", true));

    await scan("meeple-b");
    typeName("Max (Gast)");
    await act(async () => toggle().click());

    expect(
      screen.getByText("Anonymer Meeple (Max (Gast))"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();

    await scan("inv-4");

    expect(transferMock).toHaveBeenCalledWith("copy-1", {
      kind: "external",
      externalName: "Max (Gast)",
    });
    expect(
      screen.getByText(
        "Azul (inv-4) – weitergegeben → Anonymer Meeple (Max (Gast))",
      ),
    ).toBeInTheDocument();
  });

  it("switches off and clears the target when the name is emptied", async () => {
    setup();
    typeName("Max");
    await act(async () => toggle().click());
    expect(screen.getByText("Anonymer Meeple (Max)")).toBeInTheDocument();

    typeName("");

    expect(toggle()).not.toBeChecked();
    expect(screen.queryByText(/^Ziel:/)).not.toBeInTheDocument();
    expect(screen.getByText("Noch kein Ziel.")).toBeInTheDocument();
  });

  it("shows a missing Sammelkonto as log error instead of crashing", async () => {
    const scan = setup();
    resolveMock.mockResolvedValue({ kind: "games", games: [GAME] });
    transferMock.mockResolvedValue({
      error:
        'Sammelkonto "Anonymer Meeple" fehlt — bitte den Seed erneut ausführen.',
    });

    typeName("Max");
    await act(async () => toggle().click());
    await scan("inv-4");

    expect(
      screen.getByText(
        'Azul (inv-4) – Sammelkonto "Anonymer Meeple" fehlt — bitte den Seed erneut ausführen.',
      ),
    ).toBeInTheDocument();
  });
});

describe("TransferSeries — alle Spiele einer Einheit übergeben", () => {
  it("offers to hand over every game of a scanned unit to the current target", async () => {
    const scan = setup();
    const GAME_2 = { ...GAME, id: "copy-2", inventoryNumber: 5 };
    resolveMock.mockResolvedValueOnce(BEA_QR).mockResolvedValueOnce({
      kind: "unit",
      unit: { id: "unit-k1", code: "OM-BOX-0001", label: "Kiste 1" },
      contents: [GAME, GAME_2],
    });
    validateMock.mockResolvedValue({ success: true });
    transferMock.mockResolvedValue(transferred("handover", true));

    await scan("meeple-b");
    await choose(/Zum Ausleihen/);
    await scan("OM-BOX-0001");
    expect(transferMock).not.toHaveBeenCalled();

    await press("Alle 2 Spiele übergeben");

    expect(transferMock).toHaveBeenCalledTimes(2);
    expect(transferMock).toHaveBeenLastCalledWith(
      "copy-2",
      expect.objectContaining({ kind: "meeple", meepleId: "meeple-b" }),
    );
    expect(screen.getByText("2 Spiele übergeben")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Ziel wechseln" }),
    ).not.toBeInTheDocument();
  });
});

describe("TransferSeries — Einheit in Einheit (#720)", () => {
  const UNIT_A = {
    kind: "unit",
    unit: { id: "unit-a", code: "OM-EVENT-test", label: "Event" },
    contents: [],
  };
  const UNIT_B = {
    kind: "unit",
    unit: { id: "unit-b", code: "OM-BOX-0001", label: "Kiste 1" },
    contents: [GAME],
  };

  it("labels the bulk move and the nesting action with both unit names", async () => {
    const scan = setup();
    resolveMock.mockResolvedValueOnce(UNIT_A).mockResolvedValueOnce(UNIT_B);

    await scan("OM-EVENT-test");
    await scan("OM-BOX-0001");

    expect(
      screen.getByRole("button", {
        name: "Alle Spiele aus Kiste 1 (OM-BOX-0001) nach Event (OM-EVENT-test) umlagern (1)",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Kiste 1 (OM-BOX-0001) in Event (OM-EVENT-test) hineinlagern",
      }),
    ).toBeInTheDocument();
  });
});
