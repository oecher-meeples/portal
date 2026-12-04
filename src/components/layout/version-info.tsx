import type { AppVersion } from "@/lib/utils/app-version";

/** Dezente Zeile am Seitenende: welcher Stand läuft gerade (#1017). */
export function VersionInfo({ version }: { version: AppVersion }) {
  return (
    <p className="text-muted-foreground mt-8 text-center text-xs break-all">
      Version {version.name && `${version.name} · `}
      <a
        href={version.commitUrl}
        target="_blank"
        rel="noreferrer"
        className="font-mono underline underline-offset-2"
      >
        {version.shortCommit}
      </a>
    </p>
  );
}
