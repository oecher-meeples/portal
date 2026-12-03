"use client";

import { useId } from "react";
import type { ReactNode } from "react";
import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { Field } from "@/components/ui/field";

/** Beschriftetes Feld, dessen Button ein Kalender-Popup öffnet — die Hülle
 * von `DatePicker` und `DateRangePicker`. */
export function DatePickerField({
  id,
  label,
  fieldClassName,
  required,
  disabled,
  open,
  onOpenChange,
  text,
  isEmpty,
  children,
}: {
  id: string;
  label: ReactNode;
  fieldClassName?: string;
  required?: boolean;
  disabled?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Beschriftung des Buttons: gewählter Wert oder Aufforderung. */
  text: string;
  /** Ohne Wert erscheint `text` gedämpft. */
  isEmpty: boolean;
  children: ReactNode;
}) {
  const popupId = useId();

  return (
    <Field label={label} htmlFor={id} className={fieldClassName}>
      <PopoverPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <PopoverPrimitive.Trigger
          id={id}
          disabled={disabled}
          aria-required={required}
          className="border-input focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-transparent px-3 text-sm outline-none focus-visible:ring-3 disabled:pointer-events-none disabled:opacity-50"
        >
          <span className={cn(isEmpty && "text-muted-foreground")}>{text}</span>
          <CalendarIcon className="text-muted-foreground size-4 shrink-0" />
        </PopoverPrimitive.Trigger>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Positioner sideOffset={4} className="z-50">
            <PopoverPrimitive.Popup
              id={popupId}
              className="bg-popover text-popover-foreground ring-foreground/10 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 rounded-lg shadow-md ring-1 outline-none"
            >
              {children}
            </PopoverPrimitive.Popup>
          </PopoverPrimitive.Positioner>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </Field>
  );
}
