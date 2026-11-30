import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const SIZE = 96;
const FETCH_TIMEOUT_MS = 5000;

/** Rundes PNG (Kreis-Ausschnitt, mittig) aus einem Profilbild. */
export async function toRoundAvatarPng(image: Buffer): Promise<Uint8Array> {
  const mask = Buffer.from(
    `<svg width="${SIZE}" height="${SIZE}"><circle cx="${SIZE / 2}" cy="${SIZE / 2}" r="${SIZE / 2}"/></svg>`,
  );
  return sharp(image)
    .resize(SIZE, SIZE, { fit: "cover" })
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
}

/**
 * Lädt die Profilbilder für den bunten Schichtplan-Export (#825) und macht sie
 * rund. Nicht ladbare Bilder werden übersprungen — der Export soll an einem
 * fehlenden Bild nie scheitern.
 */
export async function loadRoundAvatars(
  entries: { helperId: string; url: string }[],
): Promise<Map<string, Uint8Array>> {
  const result = new Map<string, Uint8Array>();
  await Promise.all(
    entries.map(async ({ helperId, url }) => {
      try {
        const response = await fetch(url, {
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        });
        if (!response.ok) return;
        result.set(
          helperId,
          await toRoundAvatarPng(Buffer.from(await response.arrayBuffer())),
        );
      } catch {
        // Bild nicht erreichbar oder kein gültiges Bild — Block bleibt ohne Foto.
      }
    }),
  );
  return result;
}

/**
 * Vereinslogo ohne Skyline für die obere rechte Ecke der PDF-Exporte (#835):
 * transparente Ränder abgeschnitten (der reservierte Platz soll nicht größer
 * sein als das Bild) und auf eine für Druck ausreichende Größe verkleinert.
 * Fehlt die Datei, gibt es kein Logo — der Export läuft trotzdem.
 */
export async function loadTrimmedLogo(): Promise<Uint8Array | undefined> {
  try {
    const file = await readFile(
      path.join(
        process.cwd(),
        "public/icons/Logo-Oecher-Meeples-ohne-Skyline.png",
      ),
    );
    return await sharp(file).trim().resize({ height: 240 }).png().toBuffer();
  } catch {
    return undefined;
  }
}
