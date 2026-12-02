/** Google-Maps-Suche für einen Ort als Freitext (#1007). */
export function mapsSearchUrl(location: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;
}
