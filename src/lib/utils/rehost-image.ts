import "server-only";
import { downloadRemoteImage } from "@/lib/utils/remote-image";
import { putBlob } from "@/lib/utils/s3";

/**
 * Übernimmt ein fremdes Bild in den eigenen Blob-Speicher und liefert den
 * Objekt-Key (`<pathBase>-<zufall>.<endung>`). `null` bei jedem Fehler: kein
 * Speichern soll an einem nicht ladbaren Bild scheitern.
 */
export async function rehostRemoteImage(
  imageUrl: string,
  pathBase: string,
): Promise<string | null> {
  try {
    const image = await downloadRemoteImage(imageUrl);
    return await putBlob(
      `${pathBase}.${image.extension}`,
      image.bytes,
      image.contentType,
    );
  } catch (error) {
    console.warn(`Bild konnte nicht übernommen werden: ${imageUrl}`, error);
    return null;
  }
}
