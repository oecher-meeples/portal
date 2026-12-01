import { formatShortIdSlug } from "@/lib/short-id/short-id";

/** „inv-200" — womit ein Dialog zeigt, welches Exemplar gemeint ist (#849). */
export function copyLabelFor(inventoryNumber: number | null) {
  return inventoryNumber === null
    ? undefined
    : formatShortIdSlug({ kind: "inv", id: inventoryNumber });
}

export function withCopyLabel(title: string, copyLabel?: string) {
  return copyLabel ? `${title} · ${copyLabel}` : title;
}
