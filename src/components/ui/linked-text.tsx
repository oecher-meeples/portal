import { parseLinkedText } from "@/lib/utils/linked-text";

/** Freitext mit Markdown- und nackten Links (#1114); nur `http(s):` und
 * `mailto:` werden klickbar, externe Links öffnen in einem neuen Tab. */
export function LinkedText({ text }: { text: string }) {
  return (
    <>
      {parseLinkedText(text).map((part, index) =>
        part.kind === "link" ? (
          <a
            key={index}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline underline-offset-2"
          >
            {part.text}
          </a>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  );
}
