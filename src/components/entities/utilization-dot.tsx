import { utilizationColor } from "@/lib/events/helper-overview";

/**
 * Farbiger Punkt als Auslastungs-Indikator (Rot = wenig gebucht, Grün = Ø oder
 * mehr). Mit `label` ein Bild mit Tooltip, sonst reine Dekoration. Geteilt von
 * Helfer-Übersicht, Helferpool und Schichtplan-Menü (#832).
 */
export function UtilizationDot({
  minutes,
  averageMinutes,
  label,
}: {
  minutes: number;
  averageMinutes: number;
  label?: string;
}) {
  return (
    <span
      {...(label
        ? { role: "img", "aria-label": label, title: label }
        : { "aria-hidden": true })}
      className="inline-block size-2.5 shrink-0 rounded-full"
      style={{ backgroundColor: utilizationColor(minutes, averageMinutes) }}
    />
  );
}
