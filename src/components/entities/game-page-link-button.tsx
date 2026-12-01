import { ExternalLink } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

/** Öffnet die Spieledetailseite in einem neuen Tab. */
export function GamePageLinkButton({
  boardGameSlug,
  gameTitle,
}: {
  boardGameSlug: string;
  gameTitle: string;
}) {
  return (
    <a
      href={`/ludothek/${boardGameSlug}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${gameTitle} in der Ludothek öffnen`}
      className={buttonVariants({ variant: "outline", size: "icon-sm" })}
    >
      <ExternalLink className="size-4" />
    </a>
  );
}
