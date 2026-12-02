"use client";

import {
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Explained } from "@/components/ui/explained";
import { cn } from "@/lib/utils/cn";

export type PillOption<T extends string> = {
  label: string;
  value: T;
  icon?: LucideIcon;
  /** Zusatz hinter dem Label, z. B. eine Status-Pille (#922). */
  trailing?: ReactNode;
  /** Erklärung per Tooltip bzw. Longpress (#853). */
  description?: string;
};

export function PillToggle<T extends string>({
  options,
  value,
  onChange,
  compact = false,
  disabled,
  ariaLabel,
  overflow,
}: {
  options: PillOption<T>[];
  /** `null`: keine Option aktiv. */
  value: T | null;
  /** Wird auch für die bereits aktive Option aufgerufen (Aufrufer kann
   * z. B. erneutes Klicken als Abwählen deuten). */
  onChange: (value: T) => void;
  disabled?: boolean;
  ariaLabel?: string;
  /** Text/Padding schrumpfen stufenlos per `clamp()` (fester Min/Max-Rahmen)
   * statt fixer Größe — für Stellen mit potenziell knappem Platz (z. B.
   * `PreviewTierSwitcher` im Header). Icon-Größe bleibt davon unberührt. */
  compact?: boolean;
  /** `"dropdown"`: passen die Pills nicht in die verfügbare Breite (gemessen
   * per `ResizeObserver`, kein fester Breakpoint), zeigt die Auswahl statt
   * ihrer ein Dropdown mit dem aktiven Eintrag als Beschriftung — beim
   * Verbreitern kommen die Pills zurück (#915). Ohne die Prop unverändert. */
  overflow?: "dropdown";
}) {
  if (overflow === "dropdown") {
    return (
      <OverflowPillToggle
        options={options}
        value={value}
        onChange={onChange}
        disabled={disabled}
        ariaLabel={ariaLabel}
        compact={compact}
      />
    );
  }
  return (
    <PillGroup
      options={options}
      value={value}
      onChange={onChange}
      disabled={disabled}
      ariaLabel={ariaLabel}
      compact={compact}
    />
  );
}

type GroupProps<T extends string> = {
  options: PillOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  disabled?: boolean;
  ariaLabel?: string;
  compact?: boolean;
  /** Aktiver Eintrag bekommt `aria-current` (Navigationsleisten, #915). */
  markCurrent?: boolean;
  nowrap?: boolean;
};

function PillGroup<T extends string>({
  options,
  value,
  onChange,
  compact = false,
  disabled,
  ariaLabel,
  markCurrent = false,
  nowrap = false,
}: GroupProps<T>) {
  return (
    <div
      role={ariaLabel ? "group" : undefined}
      aria-label={ariaLabel}
      className={cn(
        // Radius 1.25 rem statt `rounded-full`: einzeilig identisch (halbe
        // Höhe), bricht die Pill-Reihe um (z. B. 5 Scanner-Modi auf < sm),
        // wird daraus ein abgerundetes Rechteck statt eines Ovals, an dessen
        // Rundung die Pills hinausragen.
        "bg-muted/40 flex w-fit shrink-0 gap-1 rounded-[1.25rem] border p-1",
        nowrap ? "flex-nowrap" : "flex-wrap",
        compact ? "text-[clamp(0.6875rem,1.4vw,0.875rem)]" : "text-sm",
      )}
    >
      {options.map((option) => {
        const button = (
          <button
            type="button"
            disabled={disabled}
            aria-current={
              markCurrent && value === option.value ? "true" : undefined
            }
            onClick={() => onChange(option.value)}
            className={cn(
              "flex items-center gap-1.5 rounded-full font-medium transition-colors",
              compact
                ? "px-[clamp(0.5rem,1.2vw,0.75rem)] py-[clamp(0.125rem,0.4vw,0.25rem)]"
                : "px-3 py-1",
              value === option.value
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.icon && <option.icon className="size-3.5 shrink-0" />}
            {option.label}
            {option.trailing}
          </button>
        );
        return option.description ? (
          <Explained key={option.value} text={option.description}>
            {button}
          </Explained>
        ) : (
          <Fragment key={option.value}>{button}</Fragment>
        );
      })}
    </div>
  );
}

/** Pills, solange sie nebeneinander passen — sonst ein Dropdown (#915). Die
 * Pills werden zum Messen immer unsichtbar mitgerendert (`nowrap`), ihre
 * natürliche Breite wird gegen die des Containers verglichen. */
function OverflowPillToggle<T extends string>(props: GroupProps<T>) {
  const { options, value, onChange, disabled, ariaLabel } = props;
  const wrapperRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [collapsed, setCollapsed] = useState(false);

  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    const measure = measureRef.current;
    if (!wrapper || !measure) return;
    const check = () => setCollapsed(measure.scrollWidth > wrapper.clientWidth);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, [options]);

  const active = options.find((option) => option.value === value);

  return (
    <div ref={wrapperRef} className="relative w-full min-w-0">
      <div
        ref={measureRef}
        aria-hidden
        inert
        className="pointer-events-none invisible absolute h-0 overflow-hidden whitespace-nowrap"
      >
        <PillGroup {...props} nowrap markCurrent={false} />
      </div>
      {collapsed ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="outline"
                size="sm"
                disabled={disabled}
                aria-label={ariaLabel}
              >
                {active?.label ?? "Auswählen"}
                {active?.trailing}
                <ChevronDown className="size-4" />
              </Button>
            }
          />
          <DropdownMenuContent align="start" className="w-auto">
            <DropdownMenuRadioGroup
              value={value ?? ""}
              onValueChange={(next) => onChange(next as T)}
            >
              {options.map((option) => (
                <DropdownMenuRadioItem key={option.value} value={option.value}>
                  {option.label}
                  {option.trailing}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <PillGroup {...props} nowrap markCurrent />
      )}
    </div>
  );
}
