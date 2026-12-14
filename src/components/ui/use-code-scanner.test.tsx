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

describe("useCodeScanner — Protokoll (#571)", () => {
  beforeEach(() => decodeMock.mockReset());

  it("meldet Start, Erkennung und den Fehler beim Kamerastart", async () => {
    const lines: string[] = [];
    const onDetected = vi.fn();
    decodeMock.mockImplementationOnce(async (_device, _video, callback) => {
      callback(null, new Error("not found"));
      const read = {
        getText: () => "4002051694104",
        getBarcodeFormat: () => 2,
      };
      callback(read);
      callback(read);
      return { stop: vi.fn() };
    });
    const { result } = renderHook(() =>
      useCodeScanner({ onDetected, onLog: (line) => lines.push(line) }),
    );
    (result.current.videoRef as { current: unknown }).current =
      document.createElement("video");

    await act(() => result.current.start());
    decodeMock.mockRejectedValueOnce(new Error("Permission denied"));
    await act(() => result.current.start());

    expect(onDetected).toHaveBeenCalledWith("4002051694104");
    expect(lines.join("\n")).toMatch(/Kamerastart ·/);
    expect(lines.join("\n")).toMatch(/4002051694104.*1 Fehlversuche/);
    expect(lines.join("\n")).toMatch(
      /fehlgeschlagen: Error: Permission denied/,
    );
  });
});

describe("useCodeScanner — Doppellesung (#571)", () => {
  beforeEach(() => decodeMock.mockReset());

  type Read = { getText: () => string; getBarcodeFormat: () => number };
  type Callback = (result: Read | null, error?: Error) => void;

  const read = (text: string): Read => ({
    getText: () => text,
    getBarcodeFormat: () => 2,
  });

  async function scanning() {
    let callback!: Callback;
    decodeMock.mockImplementationOnce(async (_device, _video, given) => {
      callback = given;
      return { stop: vi.fn() };
    });
    const onDetected = vi.fn();
    const hook = renderHook(() => useCodeScanner({ onDetected }));
    (hook.result.current.videoRef as { current: unknown }).current =
      document.createElement("video");
    await act(() => hook.result.current.start());
    return {
      onDetected,
      scan: (result: Read | null) =>
        act(() => callback(result, result ? undefined : new Error("none"))),
    };
  }

  it("ignores a single read", async () => {
    const { scan, onDetected } = await scanning();

    scan(read("111"));

    expect(onDetected).not.toHaveBeenCalled();
  });

  it("accepts the second equal read, misses in between do not matter", async () => {
    const { scan, onDetected } = await scanning();

    scan(read("111"));
    scan(null);
    scan(null);
    scan(read("111"));

    expect(onDetected).toHaveBeenCalledExactlyOnceWith("111");
  });

  it("starts over after a different read", async () => {
    const { scan, onDetected } = await scanning();

    scan(read("111"));
    scan(read("222"));
    scan(read("111"));
    expect(onDetected).not.toHaveBeenCalled();

    scan(read("111"));
    expect(onDetected).toHaveBeenCalledExactlyOnceWith("111");
  });

  it("counts a read after two seconds as the first one again", async () => {
    const { scan, onDetected } = await scanning();
    const now = vi.spyOn(Date, "now").mockReturnValue(10_000);

    scan(read("111"));
    now.mockReturnValue(12_001);
    scan(read("111"));

    expect(onDetected).not.toHaveBeenCalled();
    now.mockRestore();
  });
});
