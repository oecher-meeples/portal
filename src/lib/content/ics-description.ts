/**
 * Google-Kalender liefert Beschreibungen im ICS-Feed als HTML (`<a href>`,
 * `<br>`, …). Roh angezeigt erscheinen die Tags als Text (#694). Hier wird
 * das HTML auf Markdown reduziert (Links bleiben klickbar, alles andere
 * fällt weg); `MarkdownContent` rendert das Ergebnis auf der Detailseite.
 */
const HAS_TAG = /<\/?[a-z][^>]*>/i;
const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&nbsp;": " ",
};

export function icsDescriptionToMarkdown(description: string): string {
  if (!HAS_TAG.test(description)) return description;

  const text = description
    .replace(
      /<a\s[^>]*href=["'](https?:\/\/[^"']+|mailto:[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
      (_, href: string, label: string) =>
        `[${label.replace(/<[^>]*>/g, "").trim() || href}](${href})`,
    )
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (entity) => ENTITIES[entity]);

  return text.replace(/\n{3,}/g, "\n\n").trim();
}

/** Markdown klappt einzelne Zeilenumbrüche zu Leerzeichen zusammen. Die Zeilen
 * eines Kalendertexts bleiben als harte Umbrüche (zwei Leerzeichen) erhalten,
 * Leerzeilen trennen weiter Absätze (#1007). */
export function keepLineBreaks(markdown: string): string {
  return markdown.replace(/\r\n?/g, "\n").replace(/([^\n])\n(?=[^\n])/g, "$1  \n");
}

/** Kurzfassung für Karten: Markdown-Links auf ihren Text reduziert, Zeilen
 * bleiben erhalten (die Karte zeigt sie mit `white-space: pre-line`, #1007),
 * mehrfache Leerzeilen und Leerzeichen werden geglättet. */
export function markdownToExcerpt(markdown: string): string {
  return markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n[\n ]*/g, "\n")
    .trim();
}
