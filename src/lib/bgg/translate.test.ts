import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TranslationApiError, translateToGerman } from "./translate";

function mockFetchOnce(ok: boolean, status: number, body: unknown) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok,
    status,
    json: async () => body,
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("translateToGerman", () => {
  beforeEach(() => {
    vi.stubEnv("TRANSLATE_API_URL", "");
    vi.stubEnv("TRANSLATE_API_USER", "portal");
    vi.stubEnv("TRANSLATE_API_PASSWORD", "geheim");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("returns the translated text from a successful response", async () => {
    mockFetchOnce(true, 200, { translatedText: "Baue einen modernen Zoo." });

    const result = await translateToGerman("Build a modern zoo.");

    expect(result).toBe("Baue einen modernen Zoo.");
  });

  it("posts the text with Basic Auth and without an API key", async () => {
    const fetchMock = mockFetchOnce(true, 200, { translatedText: "…" });

    await translateToGerman("Build a modern zoo.");

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("https://translate.rodnoc.it/translate");
    expect(options.headers.Authorization).toBe(
      `Basic ${Buffer.from("portal:geheim").toString("base64")}`,
    );
    expect(JSON.parse(options.body)).toEqual({
      q: "Build a modern zoo.",
      source: "en",
      target: "de",
      format: "text",
    });
  });

  it("uses TRANSLATE_API_URL when set", async () => {
    vi.stubEnv("TRANSLATE_API_URL", "http://localhost:5000");
    const fetchMock = mockFetchOnce(true, 200, { translatedText: "…" });

    await translateToGerman("Build a modern zoo.");

    expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:5000/translate");
  });

  it("sends no Authorization header without credentials (IP allowlist)", async () => {
    vi.stubEnv("TRANSLATE_API_USER", "");
    vi.stubEnv("TRANSLATE_API_PASSWORD", "");
    const fetchMock = mockFetchOnce(true, 200, { translatedText: "…" });

    await translateToGerman("Build a modern zoo.");

    expect(fetchMock.mock.calls[0][1].headers).toEqual({
      "Content-Type": "application/json",
    });
  });

  it("returns the input unchanged and skips the API call for blank text", async () => {
    const fetchMock = mockFetchOnce(true, 200, {});

    const result = await translateToGerman("   ");

    expect(result).toBe("   ");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("throws TranslationApiError for a non-2xx HTTP response", async () => {
    mockFetchOnce(false, 456, {});

    await expect(translateToGerman("Build a modern zoo.")).rejects.toThrow(
      TranslationApiError,
    );
  });

  it("translates a fetch timeout into a readable TranslationApiError", async () => {
    const timeoutError = new Error("The operation was aborted");
    timeoutError.name = "TimeoutError";
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(timeoutError));

    await expect(translateToGerman("Build a modern zoo.")).rejects.toThrow(
      "Die Anfrage an den Übersetzungsdienst hat zu lange gedauert.",
    );
  });

  it("throws TranslationApiError when the response has no translation", async () => {
    mockFetchOnce(true, 200, {});

    await expect(translateToGerman("Build a modern zoo.")).rejects.toThrow(
      TranslationApiError,
    );
  });
});
