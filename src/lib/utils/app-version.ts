import "server-only";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const REPOSITORY_URL = "https://github.com/oecher-meeples/portal";

export type AppVersion = {
  /** Release-Tag, sonst Branch-Name, sonst leer. */
  name: string;
  shortCommit: string;
  commitUrl: string;
};

type VersionSource = { tag?: string; branch?: string; commit?: string };

async function git(...args: string[]): Promise<string> {
  try {
    const { stdout } = await promisify(execFile)("git", args);
    return stdout.trim();
  } catch {
    return "";
  }
}

/** Nur für `next dev`: bewusst ohne Cache, damit ein Branch-Wechsel sofort
 * sichtbar ist. */
async function readFromGit(): Promise<VersionSource> {
  const [tags, branch, commit] = await Promise.all([
    git("tag", "--points-at", "HEAD", "--sort=-v:refname"),
    git("branch", "--show-current"),
    git("rev-parse", "HEAD"),
  ]);
  return { tag: tags.split("\n")[0], branch, commit };
}

/**
 * Welcher Stand läuft gerade? Im Docker-Image setzt der Build die Werte als
 * Umgebungsvariablen (siehe Dockerfile), lokal liefert sie `git`. `null`,
 * wenn kein Commit bekannt ist.
 */
export async function getAppVersion(): Promise<AppVersion | null> {
  let source: VersionSource = {
    tag: process.env.APP_VERSION_TAG,
    branch: process.env.APP_BRANCH,
    commit: process.env.APP_COMMIT,
  };
  if (!source.commit && process.env.NODE_ENV === "development") {
    source = await readFromGit();
  }
  if (!source.commit) return null;
  return {
    name: source.tag || source.branch || "",
    shortCommit: source.commit.slice(0, 7),
    commitUrl: `${REPOSITORY_URL}/commit/${source.commit}`,
  };
}
