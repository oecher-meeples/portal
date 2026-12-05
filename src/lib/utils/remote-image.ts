import "server-only";
import { request as httpsRequest } from "node:https";
import type { IncomingMessage } from "node:http";
import { isIP } from "node:net";
import {
  createPublicLookup,
  isPublicAddress,
  PRIVATE_ADDRESS_MESSAGE,
} from "@/lib/utils/public-address";

export const REMOTE_IMAGE_MAX_BYTES = 15 * 1024 * 1024;
const TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 3;

export type RemoteImage = {
  bytes: Buffer;
  contentType: string;
  extension: "jpg" | "png" | "webp" | "gif";
};

/** Bildformat anhand der ersten Bytes — dem `Content-Type` des fremden
 * Servers wird nicht geglaubt. Bewusst ohne SVG (kann Skripte enthalten). */
export function sniffImageType(
  bytes: Buffer,
): Pick<RemoteImage, "contentType" | "extension"> | null {
  const startsWith = (signature: number[], offset = 0) =>
    signature.every((byte, index) => bytes[offset + index] === byte);
  const ascii = (from: number, to: number) =>
    bytes.subarray(from, to).toString("latin1");

  if (startsWith([0xff, 0xd8, 0xff])) {
    return { contentType: "image/jpeg", extension: "jpg" };
  }
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { contentType: "image/png", extension: "png" };
  }
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") {
    return { contentType: "image/webp", extension: "webp" };
  }
  if (["GIF87a", "GIF89a"].includes(ascii(0, 6))) {
    return { contentType: "image/gif", extension: "gif" };
  }
  return null;
}

/** Nur `https` auf dem Standardport, ohne Zugangsdaten und ohne direkt
 * angegebene private Adresse (bei IP-Literalen läuft kein DNS-`lookup`). */
export function assertFetchableUrl(value: string, base?: URL): URL {
  const url = new URL(value, base);
  if (url.protocol !== "https:" || url.port || url.username || url.password) {
    throw new Error("Nur gewöhnliche https-Adressen sind erlaubt.");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) && !isPublicAddress(host)) {
    throw new Error(PRIVATE_ADDRESS_MESSAGE);
  }
  return url;
}

export type RequestImage = (
  url: URL,
  signal: AbortSignal,
) => Promise<IncomingMessage>;

const requestOverHttps: RequestImage = (url, signal) =>
  new Promise((resolve, reject) => {
    httpsRequest(
      url,
      { signal, lookup: createPublicLookup(), headers: { accept: "image/*" } },
      resolve,
    )
      .on("error", reject)
      .end();
  });

async function readLimited(response: IncomingMessage): Promise<Buffer> {
  const tooLarge = () => new Error("Das Bild ist zu groß.");
  if (Number(response.headers["content-length"]) > REMOTE_IMAGE_MAX_BYTES) {
    response.destroy();
    throw tooLarge();
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of response) {
    size += (chunk as Buffer).length;
    if (size > REMOTE_IMAGE_MAX_BYTES) throw tooLarge();
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

/**
 * Lädt ein Bild von einer fremden URL (#1061) — mit SSRF-Schutz (auch nach
 * Weiterleitungen), Größenlimit, Gesamt-Timeout und Formatprüfung. Wirft bei
 * jedem Verstoß.
 */
export async function downloadRemoteImage(
  imageUrl: string,
  request: RequestImage = requestOverHttps,
): Promise<RemoteImage> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = assertFetchableUrl(imageUrl);

  for (let redirects = 0; redirects <= MAX_REDIRECTS; redirects += 1) {
    const response = await request(url, signal);
    const status = response.statusCode ?? 0;
    const location = response.headers.location;
    if (status >= 300 && status < 400 && location) {
      response.destroy();
      url = assertFetchableUrl(location, url);
      continue;
    }
    if (status !== 200) {
      response.destroy();
      throw new Error(`Das Bild ist nicht abrufbar (Status ${status}).`);
    }
    const bytes = await readLimited(response);
    const type = sniffImageType(bytes);
    if (!type) throw new Error("Die Datei ist kein unterstütztes Bild.");
    return { bytes, ...type };
  }
  throw new Error("Zu viele Weiterleitungen.");
}
