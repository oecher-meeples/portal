import "server-only";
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
