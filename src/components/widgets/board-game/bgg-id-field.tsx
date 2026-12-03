"use client";

import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { BggIdSearchDialog } from "@/components/widgets/board-game/bgg-id-search-dialog";

/**
 * BGG-ID-Feld mit Lupen-Icon zur Namenssuche (#206) — analog
 * `ExplainerVideoField`s Scan-Icon. Das Icon erscheint nur, solange das Feld
 * leer ist: eine bereits bekannte BGG-ID soll nicht versehentlich per Suche
 * überschrieben werden.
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
  /** Fertige Eingabe: Feld verlassen oder Suchtreffer übernommen — für
   * Seiten, die ohne Speichern-Button arbeiten (#1011). */
  onCommit?: (bggId: string) => void;
  inputClassName?: string;
}) {
  return (
    <Field label="BGG-ID" htmlFor={`${idPrefix}-bgg-id`}>
      <div className="flex gap-2">
        <Input
          id={`${idPrefix}-bgg-id`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={(event) => onCommit?.(event.target.value)}
          placeholder="optional, z. B. 342942"
          className={inputClassName}
        />
        {value.trim().length === 0 && (
          <BggIdSearchDialog
            title={title}
            onSelect={(bggId) => {
              onChange(bggId);
              onCommit?.(bggId);
            }}
          />
        )}
      </div>
    </Field>
  );
}
