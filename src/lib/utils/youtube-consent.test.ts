// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  YOUTUBE_CONSENT_KEY,
  readYoutubeConsent,
  useYoutubeConsent,
  writeYoutubeConsent,
} from "./youtube-consent";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("YouTube-Einwilligung (#568)", () => {
  it("gilt ohne Eintrag als nicht erteilt", () => {
    expect(readYoutubeConsent()).toBe(false);
  });

  it("speichert die Einwilligung und löscht beim Widerruf den Eintrag", () => {
    writeYoutubeConsent(true);
    expect(readYoutubeConsent()).toBe(true);

    writeYoutubeConsent(false);
    expect(localStorage.getItem(YOUTUBE_CONSENT_KEY)).toBeNull();
  });

  it("bleibt ohne nutzbaren Speicher ohne Fehler bei „nicht erteilt“", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);

    expect(() => writeYoutubeConsent(true)).not.toThrow();
    expect(readYoutubeConsent()).toBe(false);
  });

  it("meldet Änderungen aus demselben und aus anderen Tabs", () => {
    const { result, unmount } = renderHook(() => useYoutubeConsent());
    expect(result.current).toBe(false);

    act(() => writeYoutubeConsent(true));
    expect(result.current).toBe(true);

    act(() => {
      localStorage.removeItem(YOUTUBE_CONSENT_KEY);
      window.dispatchEvent(new StorageEvent("storage"));
    });
    expect(result.current).toBe(false);

    unmount();
  });
});
