/** Buchstaben, die NFD nicht in Grundbuchstabe + Diakritikum zerlegt, plus die
 * deutschen Umlaute, die als `ae`/`oe`/`ue` lesbar bleiben. */
const TRANSLITERATIONS: Record<string, string> = {
  ä: "ae",
  ö: "oe",
  ü: "ue",
  ß: "ss",
  æ: "ae",
  œ: "oe",
  ø: "o",
  ł: "l",
};

/**
 * Same normalisation for every slugged model (BoardGame, Event, …) — one place,
 * no duplicate rules. Nie leer (#1144): bleibt nach dem Filtern nichts übrig
 * („???“, „上海“), gilt `fallback`.
 */
export function slugify(input: string, fallback = "spiel") {
  const slug = input
    .toLowerCase()
    .normalize("NFC")
    .replace(/[äöüßæœøł]/g, (letter) => TRANSLITERATIONS[letter])
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || fallback;
}

/** Appends -2, -3, … to the base slug until `isTaken` reports it as free. */
export async function uniqueSlug(
  title: string,
  isTaken: (slug: string) => Promise<boolean>,
  fallback?: string,
) {
  const base = slugify(title, fallback);
  let slug = base;
  let suffix = 2;

  while (await isTaken(slug)) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }

  return slug;
}
