/** Ein Stück Freitext mit Links (#1114): reiner Text oder ein Link mit
 * Anzeigetext. */
export type LinkedTextPart =
  { kind: "text"; text: string } | { kind: "link"; text: string; href: string };

const SAFE_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

/** Markdown-Link `[Text](url)` oder nackte `http(s)://`- bzw.
 * `mailto:`-Adresse. */
const LINK_PATTERN =
  /\[([^\]\n]+)\]\(([^)\s]+)\)|\b(?:https?:\/\/|mailto:)[^\s<>()]+/gi;

/** Nur `http(s):` und `mailto:` gelten als Link, alles andere
 * (`javascript:` …) bleibt Text. */
export function safeLinkHref(raw: string): string | null {
  try {
    const url = new URL(raw);
    return SAFE_PROTOCOLS.has(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/** Satzzeichen am Ende einer nackten URL gehören zum Satz, nicht zum Link. */
function splitTrailingPunctuation(url: string): [string, string] {
  const match = /[.,;:!?]+$/.exec(url);
  return match ? [url.slice(0, match.index), match[0]] : [url, ""];
}

/** Zerlegt Freitext in Text und sichere Links (#1114). Unsichere oder
 * ungültige Links bleiben unverändert als Text stehen. */
export function parseLinkedText(input: string): LinkedTextPart[] {
  const parts: LinkedTextPart[] = [];
  const pushText = (text: string) => {
    if (!text) return;
    const last = parts.at(-1);
    if (last?.kind === "text") last.text += text;
    else parts.push({ kind: "text", text });
  };

  let cursor = 0;
  for (const match of input.matchAll(LINK_PATTERN)) {
    pushText(input.slice(cursor, match.index));
    cursor = match.index + match[0].length;
    const [whole, label, target] = match;

    if (label !== undefined) {
      const href = safeLinkHref(target);
      if (href) parts.push({ kind: "link", text: label, href });
      else pushText(whole);
      continue;
    }

    const [url, rest] = splitTrailingPunctuation(whole);
    const href = safeLinkHref(url);
    if (href) parts.push({ kind: "link", text: url, href });
    else pushText(url);
    pushText(rest);
  }
  pushText(input.slice(cursor));
  return parts;
}

/** Hinweis unter Eingabefeldern, die Links erlauben. */
export const LINKED_TEXT_HINT =
  "Links als [Text](https://…) oder einfach die URL einfügen.";
