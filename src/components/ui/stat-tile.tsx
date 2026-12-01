import type * as React from "react";
import { CircleAlert, TriangleAlert } from "lucide-react";
import { Card, cardVariants } from "@/components/ui/card";
import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { CARD_HOVER_CLASS } from "@/components/ui/card-hover";

/** Große Kennzahl einer Kachel (#581): auf `< sm` max. 26 px statt
 * `text-3xl`, ab `sm` unverändert. */
export function StatValue({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      className={cn(
        "mt-2 font-serif text-[1.625rem] font-bold sm:text-3xl",
        className,
      )}
      {...props}
    />
  );
}

export type TileUrgency = "warning" | "danger";

/** Dringlichkeit als Symbol mit Text für Screenreader — nie nur Farbe. */
export function UrgencyIcon({ urgency }: { urgency: TileUrgency }) {
  const Icon = urgency === "danger" ? CircleAlert : TriangleAlert;
  return (
    <span className="inline-flex">
      <Icon
        className={cn(
          "size-4",
          urgency === "danger" ? "text-destructive" : "text-amber-600",
        )}
        aria-hidden
      />
      <span className="sr-only">
        {urgency === "danger" ? "Dringend" : "Handlungsbedarf"}
      </span>
    </span>
  );
}

const URGENCY_VARIANT = { warning: "warning", danger: "destructive" } as const;

function StatTileContent({
  urgency,
  label,
  value,
  hint,
}: {
  urgency?: TileUrgency;
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <>
      <p className="text-muted-foreground flex items-center gap-1.5 text-xs font-medium tracking-wider uppercase">
        {urgency && <UrgencyIcon urgency={urgency} />}
        {label}
      </p>
      <StatValue>{value}</StatValue>
      {hint && <p className="text-muted-foreground mt-1 text-sm">{hint}</p>}
    </>
  );
}

/** Pass `href` to make the tile a link to where that number comes from
 * (e.g. a dashboard stat → the filtered list behind it, #224-Folge). */
export function StatTile({
  label,
  value,
  hint,
  href,
  urgency,
}: {
  label: string;
  value: string | number;
  hint?: string;
  href?: string;
  /** Handlungsbedarf (#858): Rahmen und Symbol je Stufe. */
  urgency?: TileUrgency;
}) {
  const variant = urgency ? URGENCY_VARIANT[urgency] : "default";
  if (href) {
    return (
      <Link
        href={href}
        className={cn(
          cardVariants({ variant }),
          "block h-full",
          CARD_HOVER_CLASS,
        )}
      >
        <StatTileContent
          label={label}
          value={value}
          hint={hint}
          urgency={urgency}
        />
      </Link>
    );
  }

  return (
    <Card variant={variant} className="block">
      <StatTileContent
        label={label}
        value={value}
        hint={hint}
        urgency={urgency}
      />
    </Card>
  );
}
