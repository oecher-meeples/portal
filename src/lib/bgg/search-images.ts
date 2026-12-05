import {
  fetchBggXml,
  parser,
  SEARCH_REVALIDATE_SECONDS,
  toArray,
  type BggItem,
} from "@/lib/bgg/client";

/** BGG nimmt je `/thing`-Anfrage höchstens 20 IDs. */
export const BGG_IMAGE_BATCH_SIZE = 20;

/** Bild je BGG-ID (volle Auflösung, sonst Thumbnail) — die Namenssuche
 * `/search` liefert keine Bilder (#1067). IDs ohne Bild fehlen im Ergebnis. */
export async function fetchBggImages(
  bggIds: number[],
): Promise<Record<number, string>> {
  const ids = bggIds.slice(0, BGG_IMAGE_BATCH_SIZE);
  if (ids.length === 0) return {};
  const xml = await fetchBggXml(
    `/thing?id=${ids.join(",")}`,
    SEARCH_REVALIDATE_SECONDS,
  );
  const parsed = parser.parse(xml) as {
    items?: { item?: ThingItem | ThingItem[] };
  };
  return Object.fromEntries(
    toArray(parsed.items?.item).flatMap((item) => {
      const imageUrl = item.image ?? item.thumbnail;
      return item.id && imageUrl ? [[Number(item.id), imageUrl.trim()]] : [];
    }),
  );
}

type ThingItem = Pick<BggItem, "image"> & { id?: string; thumbnail?: string };
