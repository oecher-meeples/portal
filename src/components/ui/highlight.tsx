/**
 * Markiert eine Fundstelle in einem Text (#1029). Ohne `term` den ganzen Text,
 * mit `term` nur dessen erstes Vorkommen (Groß-/Kleinschreibung egal).
 */
export function Highlight({ text, term }: { text: string; term?: string }) {
  const needle = (term ?? text).trim().toLowerCase();
  const start = needle ? text.toLowerCase().indexOf(needle) : -1;
  if (start < 0) return text;
  const end = start + needle.length;

  return (
    <>
      {text.slice(0, start)}
      <mark className="bg-primary/25 text-foreground rounded-sm px-0.5">
        {text.slice(start, end)}
      </mark>
      {text.slice(end)}
    </>
  );
}
