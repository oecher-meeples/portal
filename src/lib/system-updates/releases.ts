import "server-only";

const RELEASES_URL =
  "https://api.github.com/repos/oecher-meeples/portal/releases?per_page=100";
const REVALIDATE_SECONDS = 60 * 60;
const FETCH_TIMEOUT_MS = 5000;

/** Markiert im Text eines GitHub Release den Abschnitt für Mitglieder.
 * `release.yml` schreibt ihn aus den Dateien in `patchnotes/`. */
export const PATCHNOTES_START = "<!-- patchnotes:start -->";
export const PATCHNOTES_END = "<!-- patchnotes:end -->";

export type SystemUpdate = {
  version: string;
  publishedAt: string;
  /** Markdown für Mitglieder, `null` bei rein technischen Releases. */
  patchnotes: string | null;
};

type GitHubRelease = {
  tag_name: string;
  published_at: string | null;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
};

/** Schneidet den Patchnotes-Abschnitt aus dem Release-Text. Die automatisch
 * erzeugten technischen Notes darunter bleiben außen vor. */
export function extractPatchnotes(body: string | null): string | null {
  if (!body) return null;
  const start = body.indexOf(PATCHNOTES_START);
  if (start === -1) return null;
  const from = start + PATCHNOTES_START.length;
  const end = body.indexOf(PATCHNOTES_END, from);
  const text = body.slice(from, end === -1 ? undefined : end).trim();
  return text || null;
}

export function toSystemUpdates(releases: GitHubRelease[]): SystemUpdate[] {
  return releases
    .filter((release) => !release.draft && !release.prerelease)
    .filter((release) => release.published_at)
    .map((release) => ({
      version: release.tag_name,
      publishedAt: release.published_at as string,
      patchnotes: extractPatchnotes(release.body),
    }))
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

/** Alle veröffentlichten Versionen, neueste zuerst. `null`, wenn GitHub
 * nicht erreichbar ist — die Seite zeigt dann einen Hinweis statt zu
 * brechen. */
export async function loadSystemUpdates(): Promise<SystemUpdate[] | null> {
  try {
    const response = await fetch(RELEASES_URL, {
      headers: { Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate: REVALIDATE_SECONDS },
    });
    if (!response.ok) return null;
    return toSystemUpdates((await response.json()) as GitHubRelease[]);
  } catch {
    return null;
  }
}
