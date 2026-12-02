import type { ComponentProps } from "react";
import { X } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils/cn";

const nativeSelectVariants = cva("border-input bg-background border text-sm", {
  variants: {
    size: {
      /** Wie `Input` in Filterleisten. */
      default: "h-8 rounded-lg px-2.5",
      /** Formularfelder in Dialogen und Abschnitten (#524). */
      md: "h-9 rounded-md px-3",
      /** Dichte Tabellen-/Inline-Auswahl. */
      compact: "h-8 rounded-md px-2 disabled:opacity-60",
    },
  },
  defaultVariants: { size: "default" },
});

/** Natives `<select>` im Stil von `Input` — für einfache Auswahllisten
 * (Filter, Sortierung, Formularfelder), wo ein Combobox zu viel wäre.
 * Mit `onClear` erscheint ein „×“ neben der Auswahl, das den Filter
 * zurücksetzt (analog `TextField onClear`, #919) — der Aufrufer übergibt
 * `onClear` nur, solange der Wert vom Ausgangswert abweicht. */
export function NativeSelect({
  className,
  size,
  onClear,
  clearLabel = "Filter zurücksetzen",
  ...props
}: Omit<ComponentProps<"select">, "size"> &
  VariantProps<typeof nativeSelectVariants> & {
    onClear?: () => void;
    clearLabel?: string;
  }) {
  const select = (
    <select
      {...props}
      className={cn(nativeSelectVariants({ size }), className)}
    />
  );
  if (!onClear) return select;
  return (
    <span className="inline-flex items-center gap-1">
      {select}
      <button
        type="button"
        onClick={onClear}
        aria-label={clearLabel}
        className="text-muted-foreground hover:text-foreground inline-flex size-6 items-center justify-center rounded"
      >
        <X className="size-4" />
      </button>
    </span>
  );
}
