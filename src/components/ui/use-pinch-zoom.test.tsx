import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { usePinchZoom } from "./use-pinch-zoom";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function stubPointer(coarse: boolean) {
  vi.stubGlobal("matchMedia", () => ({
    matches: coarse,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

function Probe() {
  const { attach, scale } = usePinchZoom();
  return <div ref={attach}>{scale.toFixed(2)}</div>;
}

const fingers = (gap: number) => [
  { clientX: 0, clientY: 0 },
  { clientX: gap, clientY: 0 },
];

function pinch(from: number, to: number) {
  const element = screen.getByText(/\d\.\d\d/);
  fireEvent.touchStart(element, { touches: fingers(from) });
  fireEvent.touchMove(element, { touches: fingers(to) });
  fireEvent.touchEnd(element, { touches: [] });
}

describe("usePinchZoom (#1053)", () => {
  it("zooms out and in with two fingers, within limits", () => {
    stubPointer(true);
    render(<Probe />);

    pinch(200, 150);
    expect(screen.getByText("0.75")).toBeInTheDocument();
    pinch(400, 10);
    expect(screen.getByText("0.40")).toBeInTheDocument();
    pinch(10, 400);
    expect(screen.getByText("1.50")).toBeInTheDocument();
  });

  it("ignores a single finger", () => {
    stubPointer(true);
    render(<Probe />);
    const element = screen.getByText("1.00");

    fireEvent.touchStart(element, { touches: [{ clientX: 0, clientY: 0 }] });
    fireEvent.touchMove(element, { touches: [{ clientX: 90, clientY: 0 }] });

    expect(screen.getByText("1.00")).toBeInTheDocument();
  });

  it("stays unchanged on devices with a fine pointer", () => {
    stubPointer(false);
    render(<Probe />);

    pinch(200, 100);

    expect(screen.getByText("1.00")).toBeInTheDocument();
  });
});
