"use client";

import { Lock, PackageX } from "lucide-react";
import { Explained } from "@/components/ui/explained";

export const UNIT_LOCKED_HINT =
  "Gesperrt: lässt sich nicht umlagern, es kommt keine Einheit hinein. Spiele dürfen rein und raus.";
const NO_GAMES_HINT = "Nimmt keine Spiele auf.";

/**
 * Kennzeichen einer Einheit (#1113): Schloss bei „gesperrt“, durchgestrichene
 * Kiste bei „Kann Spiele aufnehmen“ = aus. Die Erklärung erscheint per
 * Tooltip bzw. Longpress.
 */
export function UnitLockMarker({
  locked,
  acceptsGames,
}: {
  locked: boolean;
  acceptsGames: boolean;
}) {
  if (!locked && acceptsGames) return null;
  return (
    <span className="text-muted-foreground inline-flex items-center gap-1">
      {locked && (
        <Explained text={UNIT_LOCKED_HINT}>
          <Lock aria-label="gesperrt" className="size-3.5" />
        </Explained>
      )}
      {!acceptsGames && (
        <Explained text={NO_GAMES_HINT}>
          <PackageX aria-label="nimmt keine Spiele auf" className="size-3.5" />
        </Explained>
      )}
    </span>
  );
}
