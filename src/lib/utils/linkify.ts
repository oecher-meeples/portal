/** Zerlegt Text in reine Textstücke und `http`/`https`-Adressen (#1007).
 * Andere Schemata werden nie erkannt. */
export type TextPart = { type: "text" | "link"; value: string };

const URL_PATTERN = /https?:\/\/[^\s<>"']+/gi;
const TRAILING_PUNCTUATION = /[.,;:!?]$/;

function count(value: string, char: string) {
  return value.split(char).length - 1;
}

/** Satzzeichen und eine überzählige schließende Klammer am Ende gehören zum
 * Satz, nicht zur Adresse. */
function trimUrl(url: string): string {
  let trimmed = url;
  for (;;) {
    if (TRAILING_PUNCTUATION.test(trimmed)) {
      trimmed = trimmed.slice(0, -1);
    } else if (
      trimmed.endsWith(")") &&
      count(trimmed, ")") > count(trimmed, "(")
    ) {
      trimmed = trimmed.slice(0, -1);
    } else {
      return trimmed;
    }
  }
}

export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    const url = trimUrl(match[0]);
    // „https://" allein ist keine Adresse.
    if (/^https?:\/\/$/i.test(url)) continue;
    if (match.index > last) {
      parts.push({ type: "text", value: text.slice(last, match.index) });
    }
    parts.push({ type: "link", value: url });
    last = match.index + url.length;
  }
  if (last < text.length) {
    parts.push({ type: "text", value: text.slice(last) });
  }
  return parts;
}
