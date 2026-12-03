import { cardVariants } from "@/components/ui/card";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { CARD_HOVER_CLASS } from "@/components/ui/card-hover";
import { CardClickAffordance } from "@/components/ui/card-click-affordance";
import { cn } from "@/lib/utils/cn";
import { ICON_BADGE_CLASS } from "@/components/ui/icon-badge";

/** Fachfreie Verknüpfungs-Karte (Icon + Label), z. B. für "Schnellaktionen"
 * auf dem Admin-Dashboard oder Bereichs-Karten auf `admin/bestand`. */
export function QuickActionCard({
  href,
  label,
  icon: Icon,
  description,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Optionale Zeile unter dem Label (z. B. Kachelseiten der Admin-Gruppen). */
  description?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(cardVariants({ layout: "tile" }), CARD_HOVER_CLASS)}
    >
      <Icon className={cn(ICON_BADGE_CLASS, "size-6")} />
      <span className="font-serif text-sm font-semibold">{label}</span>
      {description && (
        <span className="text-muted-foreground text-xs">{description}</span>
      )}
      <CardClickAffordance />
    </Link>
  );
}
