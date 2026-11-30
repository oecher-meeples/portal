import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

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
vi.mock("@/components/ui/scan-feedback", () => ({
  notifyCodeDetected: vi.fn(),
}));

const { useCodeScanner } = await import("./use-code-scanner");

function setup() {
  const hook = renderHook(() => useCodeScanner({ onDetected: vi.fn() }));
  // videoRef ist ein RefObject, im Test von Hand befüllt.
  (hook.result.current.videoRef as { current: unknown }).current =
    document.createElement("video");
  return hook;
}

describe("useCodeScanner (#572)", () => {
  beforeEach(() => decodeMock.mockReset());

  it("schluckt Fehler beim Beenden der Kamera", async () => {
    const stop = vi.fn(() => {
      throw new Error("setPhotoOptions failed");
    });
    decodeMock.mockResolvedValue({ stop });
    const { result } = setup();

    await act(() => result.current.start());
    expect(result.current.status).toBe("scanning");

    expect(() => act(() => result.current.stop())).not.toThrow();
    expect(stop).toHaveBeenCalled();
    expect(result.current.status).toBe("idle");
  });

  it("beendet die Kamera, wenn stop() während start() aufgerufen wurde", async () => {
    const stop = vi.fn();
    let resolve!: (c: { stop: () => void }) => void;
    decodeMock.mockReturnValue(
      new Promise((r) => {
        resolve = r;
      }),
    );
    const { result } = setup();

    let starting!: Promise<void>;
    act(() => {
      starting = result.current.start();
    });
    await vi.waitFor(() => expect(decodeMock).toHaveBeenCalled());
    act(() => result.current.stop());
    await act(async () => {
      resolve({ stop });
      await starting;
    });

    expect(stop).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe("idle");
  });
});
