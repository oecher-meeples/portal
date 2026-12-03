import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ExplainerVideo } from "./explainer-video";
import { YOUTUBE_CONSENT_KEY } from "@/lib/utils/youtube-consent";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const URL = "https://www.youtube.com/watch?v=abc123";

const player = () => screen.queryByTitle("Erklärvideo");
const box = (name: string) => screen.getByRole("checkbox", { name });
const load = () =>
  fireEvent.click(screen.getByRole("button", { name: "YouTube laden" }));

describe("ExplainerVideo — Zwei-Klick-Lösung (#568)", () => {
  it("zeigt ohne Einwilligung nur den Platzhalter", () => {
    const { container } = render(<ExplainerVideo url={URL} />);

    expect(container.querySelector("iframe, img")).toBeNull();
    expect(box("Entscheidung merken")).not.toBeChecked();
    expect(
      screen.getByRole("link", { name: "Video auf YouTube ansehen" }),
    ).toHaveAttribute("href", URL);
  });

  it("lädt nach Klick, ohne etwas zu speichern", () => {
    render(<ExplainerVideo url={URL} />);

    load();

    expect(player()).toBeInTheDocument();
    expect(box("YouTube immer laden")).not.toBeChecked();
    expect(localStorage.getItem(YOUTUBE_CONSENT_KEY)).toBeNull();
  });

  it("merkt die Entscheidung und lädt beim nächsten Aufruf direkt", () => {
    const { unmount } = render(<ExplainerVideo url={URL} />);
    fireEvent.click(box("Entscheidung merken"));
    load();
    expect(box("YouTube immer laden")).toBeChecked();
    unmount();

    render(<ExplainerVideo url={URL} />);

    expect(player()).toBeInTheDocument();
    expect(box("YouTube immer laden")).toBeChecked();
  });

  it("löscht beim Abhaken den Eintrag, das laufende Video bleibt", () => {
    localStorage.setItem(YOUTUBE_CONSENT_KEY, "granted");
    const { unmount } = render(<ExplainerVideo url={URL} />);

    fireEvent.click(box("YouTube immer laden"));

    expect(localStorage.getItem(YOUTUBE_CONSENT_KEY)).toBeNull();
    expect(player()).toBeInTheDocument();
    unmount();

    render(<ExplainerVideo url={URL} />);
    expect(player()).toBeNull();
  });

  it("überträgt den Klick nicht auf ein anderes Video", () => {
    const { rerender } = render(<ExplainerVideo url={URL} />);
    load();

    rerender(<ExplainerVideo url="https://youtu.be/xyz789" />);

    expect(player()).toBeNull();
  });

  it("zeigt für fremde Adressen nur einen Link", () => {
    render(<ExplainerVideo url="https://example.com/video" />);

    expect(
      screen.getByRole("link", { name: "Erklärvideo ansehen" }),
    ).toBeInTheDocument();
  });
});
