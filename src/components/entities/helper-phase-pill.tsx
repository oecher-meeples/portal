import type { HelperPhase } from "@prisma/client";
import { StatusPill } from "@/components/ui/status-pill";
import { HELPER_PHASE_LABELS } from "@/lib/events/helper-phase";

/** Die eine Stelle, die weiß, wie die Helfersichtbarkeit (#676) aussieht
 * (#918). Alle drei Phasen bewusst neutral — ein Warning-/Success-Ton wäre
 * missverständlich. Hell: Accent-Hintergrund mit schwarzem Rand und Schrift,
 * dunkel: neutraler Hintergrund mit Accent-Umrandung. */
export function HelperPhasePill({ phase }: { phase: HelperPhase }) {
  return (
    <StatusPill
      label={HELPER_PHASE_LABELS[phase]}
      tone="neutral"
      className="bg-accent dark:border-accent dark:bg-muted dark:text-foreground border border-black text-black"
    />
  );
}
