import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EanSerialScanDialog } from "./ean-serial-scan-dialog";

let detect: (text: string) => void;
vi.mock("@/components/ui/code-scanner", () => ({
  CodeScanner: ({ onDetected }: { onDetected: (text: string) => void }) => {
    detect = onDetected;
    return <div>kamera</div>;
  },
}));
vi.mock("@/components/feature/admin-bestand/title-collision-dialog", () => ({
  TitleCollisionDialog: ({
    onClose,
  }: {
    onClose: (merged: boolean) => void;
  }) => <button onClick={() => onClose(false)}>Verwerfen</button>,
}));

const resolveMock = vi.fn();
const changeMock = vi.fn();
vi.mock("@/lib/ludothek/title-correction-actions", () => ({
  resolveCopyForEanScan: (...args: unknown[]) => resolveMock(...args),
  changeTitleEans: (...args: unknown[]) => changeMock(...args),
}));

const EAN = "4002051694104";

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  resolveMock.mockResolvedValue({
    success: true,
    copy: { inventoryNumber: 7, boardGameId: "t", title: "Azul" },
  });
  changeMock.mockResolvedValue({ success: true, added: [EAN], conflicts: [] });
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

async function openScanner() {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(<EanSerialScanDialog />);
  await user.click(screen.getByRole("button", { name: "EAN-Serienscan" }));
  return user;
}

const detectNow = (text: string) => act(async () => detect(text));
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
/** Ein Code, danach die Scanpause abwarten. */
async function scan(text: string) {
  await detectNow(text);
  await wait(1000);
  await wait(1000);
}
const entries = () =>
  screen.getAllByRole("listitem").map((li) => li.textContent);

describe("EanSerialScanDialog (#1011)", () => {
  it("verlangt zuerst den QR-Code des Exemplars", async () => {
    await openScanner();

    await scan(EAN);

    expect(screen.getByText(/Zuerst den QR-Code/)).toBeInTheDocument();
    expect(changeMock).not.toHaveBeenCalled();
  });

  it("speichert die EAN am Titel und wartet auf das nächste Exemplar", async () => {
    await openScanner();

    await scan("inv-7");
    expect(screen.getByText(/EAN scannen für „Azul“/)).toBeInTheDocument();
    await scan("inv-7");
    await scan(EAN);

    expect(resolveMock).toHaveBeenCalledTimes(1);
    expect(changeMock).toHaveBeenCalledWith("t", { add: [EAN] });
    expect(entries()).toEqual([`inv-7 · Azul${EAN} · hinzugefügt`]);
    expect(screen.getByText(/QR-Code eines Exemplars scannen/)).toBeVisible();
  });

  it("weist auf eine schon vorhandene EAN hin und läuft weiter", async () => {
    changeMock.mockResolvedValue({ success: true, added: [], conflicts: [] });
    await openScanner();

    await scan("inv-7");
    await scan(EAN);

    expect(entries()).toEqual([`inv-7 · Azul${EAN} · schon vorhanden`]);
  });

  it("pausiert bei einer Kollision und läuft nach „Verwerfen“ weiter", async () => {
    changeMock.mockResolvedValue({
      success: true,
      added: [],
      conflicts: [{ value: EAN, current: { title: "Azul" } }],
    });
    const user = await openScanner();

    await scan("inv-7");
    await scan(EAN);
    await scan("inv-8");
    expect(resolveMock).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Verwerfen" }));
    expect(entries()).toEqual([`inv-7 · Azul${EAN} · verworfen`]);
    await wait(1000);
    await wait(1000);
    await scan("inv-8");
    expect(resolveMock).toHaveBeenCalledTimes(2);
  });

  it("pausiert nach jedem Scan 2 Sekunden mit Countdown", async () => {
    await openScanner();

    await detectNow("inv-7");
    expect(screen.getByRole("timer")).toHaveTextContent("in 2 s");
    await detectNow(EAN);
    expect(changeMock).not.toHaveBeenCalled();
    await wait(1000);
    expect(screen.getByRole("timer")).toHaveTextContent("in 1 s");
    await wait(1000);
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
    await detectNow(EAN);

    expect(changeMock).toHaveBeenCalledTimes(1);
  });

  it("zeigt den Fehler zu einem unbekannten Exemplar", async () => {
    resolveMock.mockResolvedValue({
      error: "Kein Exemplar mit Inventarnummer 99.",
    });
    await openScanner();

    await scan("inv-99");

    expect(
      screen.getByText("Kein Exemplar mit Inventarnummer 99."),
    ).toBeVisible();
  });
});

const QR_URL = "https://short.oecher-meeples.org/id/inv-7";
const handscanner = () => screen.getByLabelText("Handscanner");

describe("EanSerialScanDialog mit Handscanner (#1102)", () => {
  it("speichert QR-Code und direkt folgende EAN ohne Scanpause", async () => {
    const user = await openScanner();
    expect(handscanner()).toHaveFocus();

    await user.type(handscanner(), `${QR_URL}{Enter}${EAN}{Enter}`);

    expect(resolveMock).toHaveBeenCalledWith(QR_URL);
    expect(changeMock).toHaveBeenCalledWith("t", { add: [EAN] });
    expect(entries()).toEqual([`inv-7 · Azul${EAN} · hinzugefügt`]);
    expect(handscanner()).toHaveValue("");
    expect(handscanner()).toHaveFocus();
  });

  it("stellt Eingaben während einer Speicherung zurück statt sie zu verwerfen", async () => {
    let finish: (value: unknown) => void = () => {};
    resolveMock.mockReturnValueOnce(new Promise((done) => (finish = done)));
    const user = await openScanner();

    await user.type(handscanner(), `${QR_URL}{Enter}`);
    await user.type(handscanner(), `${EAN}{Enter}`);
    expect(changeMock).not.toHaveBeenCalled();
    await act(async () =>
      finish({
        success: true,
        copy: { inventoryNumber: 7, boardGameId: "t", title: "Azul" },
      }),
    );

    expect(changeMock).toHaveBeenCalledWith("t", { add: [EAN] });
  });

  it("ignoriert ein leeres Enter", async () => {
    const user = await openScanner();

    await user.type(handscanner(), "   {Enter}");

    expect(resolveMock).not.toHaveBeenCalled();
    expect(screen.queryByText(/Zuerst den QR-Code/)).not.toBeInTheDocument();
    expect(handscanner()).toHaveValue("");
  });

  it("behält den Fokus nach „Exemplar überspringen“", async () => {
    const user = await openScanner();

    await user.type(handscanner(), `${QR_URL}{Enter}`);
    await user.click(
      screen.getByRole("button", { name: "Exemplar überspringen" }),
    );

    expect(handscanner()).toHaveFocus();
  });

  it("fokussiert das Feld nach dem Kollisionsdialog wieder", async () => {
    changeMock.mockResolvedValue({
      success: true,
      added: [],
      conflicts: [{ value: EAN, current: { title: "Azul" } }],
    });
    const user = await openScanner();

    await user.type(handscanner(), `${QR_URL}{Enter}${EAN}{Enter}`);
    await user.click(screen.getByRole("button", { name: "Verwerfen" }));
    await wait(0);

    expect(handscanner()).toHaveFocus();
  });
});
