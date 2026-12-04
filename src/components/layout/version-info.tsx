import type { AppVersion } from "@/lib/utils/app-version";
import { cn } from "@/lib/utils/cn";

/** Dezente Zeile am Seitenende: welcher Stand läuft gerade (#1017). */
export function VersionInfo({
  version,
  className,
}: {
  version: AppVersion;
  className?: string;
}) {
  return (
    <p className={cn("text-muted-foreground text-xs break-all", className)}>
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
