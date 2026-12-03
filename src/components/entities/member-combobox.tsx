"use client";

import { IdCombobox } from "@/components/ui/id-combobox";
import { StatusPill } from "@/components/ui/status-pill";
import {
  memberSearchLabel,
  type MemberOption,
} from "@/lib/members/member-option";

export type { MemberOption };

/**
 * Durchsuchbare Vereinsmitglied-Auswahl (#333) — `games:manage`-only, für "An
 * extern ausgeben" und das Umbuchen vom Sammelkonto. Bewusst eine eigene,
 * kleine Komponente statt `MeepleCombobox` zu verbiegen: die beiden Picker
 * durchsuchen fachlich verschiedene Tabellen (`Member` vs. `Meeple`) — nur das
 * Kombobox-Grundgerüst (Suche/Filter/Popup) ist gleich, das ist in
 * `components/ui/id-combobox` geteilt, nicht hier zu duplizieren.
 *
 * Gesucht wird über „Vorname Nachname (Nickname)“ (#878); die Zeile zeigt genau
 * diesen Text und bei Login die Kennzeichnung „Mit Portalzugang“.
 */
export function MemberCombobox({
  options,
  value,
  onValueChange,
  placeholder = "Vereinsmitglied suchen …",
}: {
  options: MemberOption[];
  value: string | null;
  onValueChange: (memberId: string | null) => void;
  placeholder?: string;
}) {
  const byId = new Map(options.map((option) => [option.id, option]));

  return (
    <IdCombobox
      options={options.map((option) => ({
        id: option.id,
        label: memberSearchLabel(option),
      }))}
      value={value}
      onValueChange={onValueChange}
      placeholder={placeholder}
      renderOption={({ id }) => {
        const member = byId.get(id);
        if (!member) return null;
        return (
          <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
            <span>{memberSearchLabel(member)}</span>
            {member.hasAccount && (
              // Deckend, damit die Pille auch auf dem gelben Hover lesbar ist.
              <StatusPill
                label="Mit Portalzugang"
                tone="info"
                className="bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300"
              />
            )}
          </span>
        );
      }}
    />
  );
}
