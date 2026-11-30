"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MultiSelectCombobox } from "@/components/ui/multi-select-combobox";

/**
 * Mehrfachauswahl aus vorhandenen Optionen plus freie Eingabe weiterer Werte
 * — fachfrei. Neue Werte erscheinen sofort als Option und sind ausgewählt;
 * Duplikate (ohne Beachtung der Groß-/Kleinschreibung) werden auf den
 * vorhandenen Eintrag abgebildet.
 */
export function CreatableMultiSelect({
  id,
  options,
  value,
  onValueChange,
  placeholder,
  addPlaceholder,
  addLabel = "Hinzufügen",
  maxLength,
}: {
  id?: string;
  options: string[];
  value: string[];
  onValueChange: (value: string[]) => void;
  placeholder?: string;
  addPlaceholder?: string;
  addLabel?: string;
  maxLength?: number;
}) {
  const [extraOptions, setExtraOptions] = useState<string[]>([]);
  const [draft, setDraft] = useState("");

  const allOptions = [...options];
  for (const extra of [...extraOptions, ...value]) {
    if (!allOptions.some((o) => o.toLowerCase() === extra.toLowerCase())) {
      allOptions.push(extra);
    }
  }

  function handleAdd() {
    const entry = draft.trim().replace(/\s+/g, " ");
    if (!entry) return;
    const existing = allOptions.find(
      (option) => option.toLowerCase() === entry.toLowerCase(),
    );
    const chosen = existing ?? entry;
    if (!existing) setExtraOptions((current) => [...current, chosen]);
    if (!value.includes(chosen)) onValueChange([...value, chosen]);
    setDraft("");
  }

  return (
    <div className="flex flex-col gap-2">
      <MultiSelectCombobox
        id={id}
        options={allOptions}
        value={value}
        onValueChange={onValueChange}
        placeholder={placeholder}
      />
      <div className="flex gap-2">
        <Input
          value={draft}
          maxLength={maxLength}
          placeholder={addPlaceholder}
          aria-label={addPlaceholder ?? addLabel}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              handleAdd();
            }
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!draft.trim()}
          onClick={handleAdd}
        >
          <Plus className="size-3.5" />
          {addLabel}
        </Button>
      </div>
    </div>
  );
}
