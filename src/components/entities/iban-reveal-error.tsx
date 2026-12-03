import { TriangleAlert } from "lucide-react";
import { cardVariants } from "@/components/ui/card";
import { isIbanLimitMessage } from "@/lib/members/iban-limit";
import { cn } from "@/lib/utils/cn";

/**
 * Fehler beim Aufdecken einer IBAN. Das eigene Abruf-Limit ist eine Warnung
 * an die betroffene Person (#858), alles andere ein Fehler.
 */
export function IbanRevealError({ message }: { message: string | null }) {
  if (!message) return null;
  if (!isIbanLimitMessage(message)) {
    return <p className="text-destructive text-sm">{message}</p>;
  }
  return (
    <p
      role="alert"
      className={cn(
        cardVariants({ size: "sm", variant: "warning" }),
        "flex-row items-center gap-2 text-sm",
      )}
    >
      <TriangleAlert className="size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}
