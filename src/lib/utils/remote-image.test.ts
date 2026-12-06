import type { IncomingMessage } from "node:http";
import { Readable } from "node:stream";
import { describe, expect, it, vi } from "vitest";
import {
  assertFetchableUrl,
  downloadRemoteImage,
  REMOTE_IMAGE_MAX_BYTES,
  sniffImageType,
} from "./remote-image";

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

function response(
  statusCode: number,
  headers: Record<string, string> = {},
  chunks: Buffer[] = [],
) {
  return Object.assign(Readable.from(chunks), {
    statusCode,
    headers,
  }) as unknown as IncomingMessage;
}

describe("sniffImageType (#1061)", () => {
  it.each([
    [JPEG, "image/jpeg"],
    [
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      "image/png",
    ],
    [Buffer.from("RIFF0000WEBPVP8 "), "image/webp"],
    [Buffer.from("GIF89a..."), "image/gif"],
  ])("recognises the format by its first bytes", (bytes, contentType) => {
    expect(sniffImageType(bytes)?.contentType).toBe(contentType);
  });

  it.each(["<svg xmlns='…'>", "<!DOCTYPE html>", ""])(
    "rejects %s",
    (content) => {
      expect(sniffImageType(Buffer.from(content))).toBeNull();
    },
  );
});

describe("assertFetchableUrl", () => {
  it.each([
    "http://cf.geekdo-images.com/a.jpg",
    "ftp://example.org/a.jpg",
    "file:///etc/passwd",
    "https://example.org:8333/a.jpg",
    "https://user:pw@example.org/a.jpg",
    "https://127.0.0.1/a.jpg",
    "https://[::1]/a.jpg",
    "https://169.254.169.254/latest/meta-data",
    "https://2130706433/a.jpg",
  ])("refuses %s", (url) => {
    expect(() => assertFetchableUrl(url)).toThrow();
  });
});

describe("downloadRemoteImage", () => {
  it("returns the bytes with the sniffed type, ignoring the header", async () => {
    const request = vi
      .fn()
      .mockResolvedValue(
        response(200, { "content-type": "text/html" }, [JPEG]),
      );

    expect(await downloadRemoteImage("https://example.org/a", request)).toEqual(
      { bytes: JPEG, contentType: "image/jpeg", extension: "jpg" },
    );
  });

  it("follows redirects", async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce(response(302, { location: "/b.jpg" }))
      .mockResolvedValueOnce(response(200, {}, [JPEG]));

    await downloadRemoteImage("https://example.org/a", request);

    expect(String(request.mock.calls[1][0])).toBe("https://example.org/b.jpg");
  });

  it("checks the target of a redirect again", async () => {
    const request = vi
      .fn()
      .mockResolvedValue(response(301, { location: "https://10.0.0.1/x" }));

    await expect(
      downloadRemoteImage("https://example.org/a", request),
    ).rejects.toThrow("privates Netz");
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("gives up after too many redirects", async () => {
    const request = vi.fn(async () => response(302, { location: "/again" }));

    await expect(
      downloadRemoteImage("https://example.org/a", request),
    ).rejects.toThrow("Weiterleitungen");
  });

  it.each([
    ["a failing status", response(404), "Status 404"],
    [
      "an announced oversize",
      response(200, { "content-length": String(REMOTE_IMAGE_MAX_BYTES + 1) }),
      "zu groß",
    ],
    [
      "an unannounced oversize",
      response(200, {}, [JPEG, Buffer.alloc(REMOTE_IMAGE_MAX_BYTES)]),
      "zu groß",
    ],
    ["a non-image", response(200, {}, [Buffer.from("<html>")]), "Bild"],
  ])("rejects %s", async (_name, reply, message) => {
    await expect(
      downloadRemoteImage(
        "https://example.org/a",
        vi.fn().mockResolvedValue(reply),
      ),
    ).rejects.toThrow(message);
  });
});
