"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Explained } from "@/components/ui/explained";
import { IdCombobox } from "@/components/ui/id-combobox";
import { useAction } from "@/components/ui/use-action";
import { assignAnonymousLoans } from "@/lib/ludothek/anonymous-loan-actions";
import type { AssignableMember } from "@/lib/ludothek/anonymous-loans";
import type { ActiveMeepleHolding } from "@/lib/ludothek/holdings-by-meeple";

const CHECKBOX_HINT =
  "Nur angehakte Buchungen werden zugewiesen. Abhaken, wenn eine gleichlautende Notiz zu einer anderen Person gehört.";

/** Genau ein Treffer für den Suchtext — dann ist er so gut wie gewählt. */
function singleMatch(members: AssignableMember[], text: string) {
  const term = text.trim().toLowerCase();
  if (!term) return null;
  const matches = members.filter((member) =>
    member.label.toLowerCase().includes(term),
  );
  return matches.length === 1 ? matches[0].id : null;
}

/**
 * Die Buchungen einer Notiz beim Sammelkonto (#854): Checkbox je Buchung,
 * Mitgliedersuche (mit der Notiz vorbelegt) und „Zuweisen".
 */
export function AnonymousLoanGroup({
  searchName,
  holdings,
  members,
  renderHolding,
}: {
  /** Name aus der Notiz, leer bei einer Buchung ohne Notiz. */
  searchName: string;
  holdings: ActiveMeepleHolding[];
  members: AssignableMember[];
  renderHolding: (
    holding: ActiveMeepleHolding,
    checkbox: ReactNode,
  ) => ReactNode;
}) {
  const [unchecked, setUnchecked] = useState<ReadonlySet<string>>(new Set());
  const [selected, setSelected] = useState<string | null>(null);
  const [search, setSearch] = useState(searchName);
  const { run, pending, error } = useAction({ refresh: true });

  const chosenIds = holdings
    .map((holding) => holding.holdingId)
    .filter((id) => !unchecked.has(id));
  const memberId = selected ?? singleMatch(members, search);

  function toggle(holdingId: string) {
    setUnchecked((previous) => {
      const next = new Set(previous);
      if (!next.delete(holdingId)) next.add(holdingId);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1 basis-56">
          <IdCombobox
            options={members}
            value={selected}
            onValueChange={setSelected}
            onInputChange={setSearch}
            initialInput={searchName}
            placeholder="Vereinsmitglied suchen …"
          />
        </div>
        <Button
          size="sm"
          disabled={pending || !memberId || chosenIds.length === 0}
          onClick={() =>
            void run(() => assignAnonymousLoans(chosenIds, memberId!))
          }
        >
          Zuweisen
        </Button>
      </div>
      {error && <p className="text-destructive text-sm">{error}</p>}
      <ul className="flex flex-col divide-y">
        {holdings.map((holding) =>
          renderHolding(
            holding,
            <Explained text={CHECKBOX_HINT}>
              <input
                type="checkbox"
                className="size-4 shrink-0"
                aria-label={`${holding.boardGameTitle} zuweisen`}
                checked={!unchecked.has(holding.holdingId)}
                onChange={() => toggle(holding.holdingId)}
              />
            </Explained>,
          ),
        )}
      </ul>
    </div>
  );
}
