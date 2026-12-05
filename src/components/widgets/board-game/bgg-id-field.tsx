"use client";

import { X } from "lucide-react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";
import { BggIdSearchDialog } from "@/components/widgets/board-game/bgg-id-search-dialog";

/**
 * BGG-ID-Feld mit „×“ zum Leeren (#1057) und Lupen-Icon zur Namenssuche
 * (#206). Die Suche bleibt auch bei gefülltem Feld erreichbar; ersetzt wird
 * die ID erst durch die bestätigte Auswahl im Dialog.
 */
export function BggIdField({
  idPrefix,
  value,
  title,
  onChange,
  onCommit,
  inputClassName,
}: {
  idPrefix: string;
  value: string;
  title: string;
  onChange: (bggId: string) => void;
  /** Fertige Eingabe: Feld verlassen, geleert oder Suchtreffer übernommen —
   * für Seiten, die ohne Speichern-Button arbeiten (#1011). */
  onCommit?: (bggId: string) => void;
  inputClassName?: string;
}) {
  function commit(bggId: string) {
    onChange(bggId);
    onCommit?.(bggId);
  }

  return (
    <Field label="BGG-ID" htmlFor={`${idPrefix}-bgg-id`}>
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Input
            id={`${idPrefix}-bgg-id`}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onBlur={(event) => onCommit?.(event.target.value)}
            placeholder="optional, z. B. 342942"
            className={cn("w-full", value && "pr-7", inputClassName)}
          />
          {value && (
            <button
              type="button"
              aria-label="BGG-ID entfernen"
              // Kein Fokuswechsel: sonst speicherte das Verlassen des Felds
              // erst noch den alten Wert.
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => commit("")}
              className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-1.5 flex items-center"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <BggIdSearchDialog title={title} onSelect={commit} />
      </div>
    </Field>
  );
}
