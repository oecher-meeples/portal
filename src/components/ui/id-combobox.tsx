"use client";

import type { ReactNode } from "react";
import { flushSync } from "react-dom";
import {
  Combobox,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
} from "@/components/ui/combobox";
import { useControlledComboboxInput } from "@/components/ui/use-controlled-combobox-input";

export type IdOption = { id: string; label: string };

/** Zusatzzeichen (Zero-Width-Space) machen gleiche Labels unterscheidbar, ohne
 * sichtbar zu sein: bei zwei Optionen mit demselben Label löst die Auswahl so
 * die richtige `id` auf, nicht die erste Übereinstimmung (#878). */
const UNIQUE_MARK = "​";

function withUniqueKeys(options: IdOption[]) {
  const seen = new Map<string, number>();
  return options.map((option) => {
    const count = seen.get(option.label) ?? 0;
    seen.set(option.label, count + 1);
    return { ...option, key: option.label + UNIQUE_MARK.repeat(count) };
  });
}

/**
 * Durchsuchbare Auswahl über `{ id, label }`-Optionen, Wert ist die `id`.
 * Fachfrei — die fachlichen Picker (`MeepleCombobox`, `MemberCombobox`, das
 * Zusammenführen-Ziel der Mitwirkenden) legen nur ihre Optionen und ihren
 * Platzhalter fest. Matched intern per Label: bei zwei gleichen Labels greift
 * die erste Übereinstimmung. Der erste Treffer ist beim Tippen hervorgehoben,
 * Enter übernimmt ihn also direkt (#573).
 */
export function IdCombobox({
  options,
  value,
  onValueChange,
  placeholder,
  initialInput,
  onInputChange,
  renderOption,
  onSubmitText,
}: {
  options: IdOption[];
  value: string | null;
  onValueChange: (id: string | null) => void;
  placeholder?: string;
  /** Vorbelegter Suchtext ohne Auswahl (z. B. ein Name, den es zu finden gilt). */
  initialInput?: string;
  /** Meldet den getippten Suchtext. */
  onInputChange?: (text: string) => void;
  /** Darstellung einer Zeile in der Liste (#878); `label` bleibt Suchtext und
   * Anzeige des Eingabefelds. Ohne Angabe steht nur das Label. */
  renderOption?: (option: IdOption) => ReactNode;
  /** Enter auf getipptem Text, bevor die Liste ihn verarbeitet (Handscanner).
   * Rückgabe: neuer Feldinhalt, danach markiert; `null` = nicht zuständig. */
  onSubmitText?: (text: string) => string | null;
}) {
  const keyed = withUniqueKeys(options);
  const selectedLabel =
    keyed.find((option) => option.id === value)?.key ?? null;
  const [inputValue, setInputValue] = useControlledComboboxInput(
    selectedLabel,
    initialInput,
  );

  return (
    <Combobox
      autoHighlight
      items={keyed.map((option) => option.key)}
      value={selectedLabel}
      inputValue={inputValue}
      onInputValueChange={(text) => {
        setInputValue(text);
        onInputChange?.(text);
      }}
      onValueChange={(key) => {
        const selected = keyed.find((option) => option.key === key);
        onValueChange(selected?.id ?? null);
      }}
    >
      <ComboboxInput
        placeholder={placeholder}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || !onSubmitText) return;
          const input = event.currentTarget;
          const next = onSubmitText(input.value);
          if (next === null) return;
          event.preventDefault();
          event.preventBaseUIHandler();
          flushSync(() => setInputValue(next));
          input.select();
        }}
      />
      <ComboboxPopup>
        <ComboboxEmpty>Keine Treffer.</ComboboxEmpty>
        <ComboboxList>
          {(key: string) => {
            const option = keyed.find((candidate) => candidate.key === key);
            return (
              <ComboboxItem key={key} value={key}>
                {option && renderOption ? renderOption(option) : option?.label}
              </ComboboxItem>
            );
          }}
        </ComboboxList>
      </ComboboxPopup>
    </Combobox>
  );
}
