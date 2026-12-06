import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const decodeMock = vi.fn();

vi.mock("@zxing/browser", () => ({
  BrowserMultiFormatReader: class {
    decodeFromVideoDevice = decodeMock;
  },
}));
vi.mock("@zxing/library", () => ({
  BarcodeFormat: { QR_CODE: 1, EAN_13: 2, EAN_8: 3 },
  DecodeHintType: { POSSIBLE_FORMATS: 0 },
}));

const { CodeScanner } = await import("./code-scanner");

// Der erste Kamerastart lädt ZXing nach; unter Last reicht 1 s nicht.
const running = () =>
  screen.findByText("Bereit — Code in den Rahmen halten", undefined, {
    timeout: 10_000,
  });

describe("CodeScanner — Autostart (#1080)", () => {
  afterEach(cleanup);

  beforeEach(() => {
    decodeMock.mockReset();
    decodeMock.mockResolvedValue({ stop: vi.fn() });
  });

  it("startet die Kamera ohne autoStart erst auf Klick", async () => {
    render(<CodeScanner onDetected={vi.fn()} />);
    expect(decodeMock).not.toHaveBeenCalled();

    await userEvent.click(
      screen.getByRole("button", { name: "Kamera starten" }),
    );

    await running();
  });

  it("startet mit autoStart genau eine Kamera, auch im StrictMode", async () => {
    render(
      <StrictMode>
        <CodeScanner autoStart onDetected={vi.fn()} />
      </StrictMode>,
    );

    await running();
    expect(decodeMock).toHaveBeenCalledTimes(1);
  });

  it("lässt sich nach dem Stoppen wieder starten", async () => {
    render(<CodeScanner autoStart onDetected={vi.fn()} />);
    await running();

    await userEvent.click(screen.getByRole("button", { name: "Stoppen" }));
    expect(decodeMock).toHaveBeenCalledTimes(1);

    await userEvent.click(
      screen.getByRole("button", { name: "Kamera starten" }),
    );
    await running();
    expect(decodeMock).toHaveBeenCalledTimes(2);
  });

  it("beendet die Kamera beim Schließen, auch wenn sie noch startet", async () => {
    const stop = vi.fn();
    let resolve!: (controls: { stop: () => void }) => void;
    decodeMock.mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
    const { unmount } = render(<CodeScanner autoStart onDetected={vi.fn()} />);
    await vi.waitFor(() => expect(decodeMock).toHaveBeenCalled());

    unmount();
    resolve({ stop });

    await vi.waitFor(() => expect(stop).toHaveBeenCalled());
  });

  it("meldet fehlenden Kamerazugriff", async () => {
    decodeMock.mockRejectedValue(new Error("Permission denied"));
    render(<CodeScanner autoStart onDetected={vi.fn()} />);

    await screen.findByText("Kein Kamerazugriff — bitte manuell eingeben");
  });
});
