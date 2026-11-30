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

/** Kurzfassung für Karten: einzeilig, Markdown-Links auf ihren Text reduziert. */
export function markdownToExcerpt(markdown: string): string {
  return markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}
