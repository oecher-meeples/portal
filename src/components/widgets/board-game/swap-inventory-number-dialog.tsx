"use client";

import { useEffect, useState } from "react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { IdCombobox } from "@/components/ui/id-combobox";
import { LoadingHint } from "@/components/ui/spinner";
import {
  loadSwapCopies,
  swapInventoryNumbers,
  type SwapCopy,
} from "@/lib/ludothek/inventory-number-swap";
import { copyLabelFor } from "@/lib/ludothek/copy-label";

const LOAD_FAILED = "Die Exemplare konnten nicht geladen werden.";
const DIALOG_TITLE = "Inventarnummer tauschen";

type SwapCopies =
  | { status: "loading" | "denied" | "error" }
  | { status: "ok"; copies: SwapCopy[] };

/** Alle tauschbaren Exemplare; `denied` ohne Berechtigung. */
function useSwapCopies(): SwapCopies {
  const [state, setState] = useState<SwapCopies>({ status: "loading" });
  useEffect(() => {
    let cancelled = false;
    loadSwapCopies()
      .then((result) => {
        if (cancelled) return;
        setState(
          result.success
            ? { status: "ok", copies: result.copies }
            : { status: "denied" },
        );
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}

const label = (copy: SwapCopy) =>
  `${copyLabelFor(copy.inventoryNumber)} · ${copy.title}`;

function CopyChoice({
  id,
  title,
  copies,
  value,
  onChange,
}: {
  id: string;
  title: string;
  copies: SwapCopy[];
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  return (
    <Field label={title} htmlFor={id}>
      <IdCombobox
        options={copies.map((copy) => ({ id: copy.id, label: label(copy) }))}
        value={value}
        onValueChange={onChange}
        placeholder="Inventarnummer oder Titel"
      />
    </Field>
  );
}

function SwapDialog({
  firstCopies,
  secondCopies,
  onOpenChange,
}: {
  /** Steht hier nur ein Exemplar, ist es gesetzt. */
  firstCopies: SwapCopy[];
  secondCopies: SwapCopy[];
  onOpenChange: (open: boolean) => void;
}) {
  const [firstId, setFirstId] = useState<string | null>(null);
  const [secondId, setSecondId] = useState<string | null>(null);
  const onlyOne = (copies: SwapCopy[]) =>
    copies.length === 1 ? copies[0] : undefined;
  const first =
    onlyOne(firstCopies) ?? firstCopies.find((copy) => copy.id === firstId);
  const others = secondCopies.filter((copy) => copy.id !== first?.id);
  const second = onlyOne(others) ?? others.find((copy) => copy.id === secondId);

  return (
    <ActionDialog
      refresh
      open
      onOpenChange={onOpenChange}
      title={DIALOG_TITLE}
      description="Für falsch beklebte Schachteln: Nur die Nummern wechseln. Zustand, Version, Wert, Standort und Historie bleiben beim Exemplar."
      submitLabel="Nummern tauschen"
      canSubmit={Boolean(first && second)}
      action={() => swapInventoryNumbers(first!, second!)}
    >
      <div className="flex flex-col gap-3">
        {firstCopies.length > 1 && (
          <CopyChoice
            id="swap-first"
            title="Erstes Exemplar"
            copies={firstCopies}
            value={firstId}
            onChange={setFirstId}
          />
        )}
        {others.length !== 1 && (
          <CopyChoice
            id="swap-second"
            title="Zweites Exemplar"
            copies={others}
            value={secondId}
            onChange={setSecondId}
          />
        )}
        {first && second && (
          <>
            <ul className="flex flex-col gap-1 text-sm">
              {[
                [first, second],
                [second, first],
              ].map(([copy, other]) => (
                <li key={copy.id}>
                  „{copy.title}“: {copyLabelFor(copy.inventoryNumber)} →{" "}
                  <strong>{copyLabelFor(other.inventoryNumber)}</strong>
                </li>
              ))}
            </ul>
            <p className="text-muted-foreground text-sm">
              Prüfe danach Buchungen und Prüfungen seit dem Bekleben: Sie können
              am falschen Exemplar erfasst worden sein.
            </p>
          </>
        )}
      </div>
    </ActionDialog>
  );
}

/** Aus dem ⋮-Menü eines Exemplars (#1064): das erste steht fest. */
export function SwapInventoryNumberDialog({
  copyId,
  onOpenChange,
}: {
  copyId: string;
  onOpenChange: (open: boolean) => void;
}) {
  const state = useSwapCopies();
  if (state.status === "denied") return null;
  if (state.status !== "ok") {
    return (
      <ActionDialog
        open
        onOpenChange={onOpenChange}
        title={DIALOG_TITLE}
        submitLabel="Nummern tauschen"
        canSubmit={false}
        action={async () => undefined}
      >
        {state.status === "loading" ? (
          <LoadingHint className="text-sm">
            Exemplare werden geladen …
          </LoadingHint>
        ) : (
          <p className="text-destructive text-sm">{LOAD_FAILED}</p>
        )}
      </ActionDialog>
    );
  }
  return (
    <SwapDialog
      firstCopies={state.copies.filter((copy) => copy.id === copyId)}
      secondCopies={state.copies}
      onOpenChange={onOpenChange}
    />
  );
}

/** Vorschlag bei einer BGG-ID-Kollision (#1064): oft sind nur die Aufkleber
 * vertauscht. Erscheint nur für Admins und nur, wenn beide Titel ein
 * nummeriertes Exemplar haben. */
export function SwapInventoryNumberSuggestion({
  boardGameId,
  otherBoardGameId,
}: {
  boardGameId: string;
  otherBoardGameId: string;
}) {
  const state = useSwapCopies();
  const [open, setOpen] = useState(false);
  if (state.status === "error") {
    return <p className="text-destructive text-sm">{LOAD_FAILED}</p>;
  }
  const copies = state.status === "ok" ? state.copies : [];
  const own = copies.filter((copy) => copy.boardGameId === boardGameId);
  const other = copies.filter((copy) => copy.boardGameId === otherBoardGameId);
  if (own.length === 0 || other.length === 0) return null;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="h-auto self-start py-1.5 whitespace-normal"
      >
        Falsch beklebt? Inventarnummern tauschen
      </Button>
      {open && (
        <SwapDialog
          firstCopies={own}
          secondCopies={other}
          onOpenChange={setOpen}
        />
      )}
    </>
  );
}
