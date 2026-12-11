"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Field } from "@/components/ui/field";
import { IdCombobox, type IdOption } from "@/components/ui/id-combobox";
import { LoadingHint } from "@/components/ui/spinner";
import {
  CompareRowsPanel,
  NO_VALUE,
  type CompareRow,
} from "@/components/ui/compare-rows-panel";
import { PartyCard } from "@/components/widgets/board-game/title-conflict-panel";
import {
  listMergeTitleOptions,
  mergeBoardGames,
  previewBoardGameMerge,
  type BoardGameMergePreview,
} from "@/lib/ludothek/board-game-merge";
import {
  MERGE_FIELD_LABELS,
  type MergeField,
  type MergeFieldChoices,
  type MergeFieldValue,
} from "@/lib/ludothek/board-game-merge-plan";
import { BOARD_GAME_KIND_LABELS } from "@/lib/ludothek/board-game-kind";
import { LANGUAGE_DEPENDENCE_LABELS } from "@/lib/ludothek/language-dependence";
import { formatPrivateInventoryNumber } from "@/lib/ludothek/private-inventory-number";
import type { BoardGameKind, LanguageDependence } from "@prisma/client";

const MOVE_LABELS: Record<keyof BoardGameMergePreview["moves"], string> = {
  copies: "Exemplare",
  collectionEntries: "Sammlungseinträge",
  eventLoans: "Event-Ausleihen",
  explainerGames: "Erklärer-Einträge",
  lfgPosts: "Spielergesuche",
  marketListings: "Marktplatz-Angebote",
  sparePartListings: "Ersatzteil-Einträge",
};

function formatValue(field: MergeField, value: MergeFieldValue) {
  if (value === null || value === "") return NO_VALUE;
  if (field === "kind") return BOARD_GAME_KIND_LABELS[value as BoardGameKind];
  if (field === "languageDependence") {
    return LANGUAGE_DEPENDENCE_LABELS[value as LanguageDependence];
  }
  return String(value);
}

/**
 * „Zusammenführen mit …“ (#892): zweiten Titel wählen, Feldkonflikte wie beim
 * BGG-Abgleich entscheiden, dann beide per `mergeBoardGames` zu einem machen.
 * Mit `otherId` (Einstieg aus der BGG-ID-/EAN-Kollision) entfällt die Auswahl.
 * Danach öffnet sich der verbleibende Titel (außer mit `stayOnPage`).
 */
export function MergeBoardGameDialog({
  boardGameId,
  boardGameTitle,
  otherId: presetOtherId,
  open,
  onOpenChange,
  onMerged,
  stayOnPage = false,
}: {
  boardGameId: string;
  boardGameTitle: string;
  otherId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nach Erfolg, vor dem Wechsel zum verbleibenden Titel. */
  onMerged?: () => void;
  /** Nach Erfolg nicht zum verbleibenden Titel wechseln — z. B. mitten im
   * EAN-Serienscan (#1011). */
  stayOnPage?: boolean;
}) {
  const router = useRouter();
  const [options, setOptions] = useState<IdOption[]>([]);
  const [otherId, setOtherId] = useState<string | null>(presetOtherId ?? null);
  const [preview, setPreview] = useState<BoardGameMergePreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [choices, setChoices] = useState<MergeFieldChoices>({});
  const [loading, setLoading] = useState<string | null>(null);

  async function loadPreview(id: string | null) {
    setOtherId(id);
    setPreview(null);
    setPreviewError(null);
    setChoices({});
    if (!id) return;
    setLoading("Vergleich wird geladen …");
    const result = await previewBoardGameMerge(boardGameId, id);
    setLoading(null);
    if ("error" in result && result.error) setPreviewError(result.error);
    else if ("value" in result && result.value) setPreview(result.value);
  }

  async function handleOpen() {
    if (presetOtherId) {
      await loadPreview(presetOtherId);
      return;
    }
    setLoading("Titel werden geladen …");
    const result = await listMergeTitleOptions(boardGameId);
    setLoading(null);
    if ("options" in result) setOptions(result.options);
    else setPreviewError(result.error);
  }

  function reset() {
    setOtherId(presetOtherId ?? null);
    setPreview(null);
    setPreviewError(null);
    setChoices({});
  }

  async function merge() {
    if (!preview || !otherId) return;
    const result = await mergeBoardGames(
      boardGameId,
      otherId,
      choices,
      preview.version,
    );
    if ("value" in result && result.value) {
      onMerged?.();
      if (!stayOnPage) {
        router.push(`/ludothek/${result.value.survivorSlug}`);
      }
      // Auch wer stehen bleibt, zeigt sonst den alten Stand (#1106).
      router.refresh();
      return { success: true as const };
    }
    return result;
  }

  const conflictRows: CompareRow[] = (preview?.conflicts ?? []).map(
    (conflict) => ({
      key: conflict.field,
      label: MERGE_FIELD_LABELS[conflict.field],
      leftValue: formatValue(conflict.field, conflict.survivor),
      rightValue: formatValue(conflict.field, conflict.dropped),
      onPickLeft: () =>
        setChoices((prev) => ({ ...prev, [conflict.field]: "survivor" })),
      onPickRight: () =>
        setChoices((prev) => ({ ...prev, [conflict.field]: "dropped" })),
    }),
  );
  const undecided = (preview?.conflicts ?? []).filter(
    (conflict) => !choices[conflict.field],
  ).length;
  const moves = preview
    ? (Object.keys(MOVE_LABELS) as (keyof typeof MOVE_LABELS)[]).filter(
        (key) => preview.moves[key] > 0,
      )
    : [];

  return (
    <ActionDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Zusammenführen · ${boardGameTitle}`}
      description="Beide Titel werden zu einem. Alle Exemplare, Sammlungseinträge und der Verlauf wandern mit, der andere Titel wird gelöscht."
      contentClassName="sm:max-w-3xl"
      submitLabel="Zusammenführen"
      pendingLabel="Führe zusammen…"
      canSubmit={preview !== null && undecided === 0}
      action={merge}
      onOpen={handleOpen}
      onReset={reset}
    >
      <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto pr-1">
        {!presetOtherId && (
          <Field label="Zusammenführen mit">
            <IdCombobox
              options={options}
              value={otherId}
              onValueChange={(id) => void loadPreview(id)}
              placeholder="Titel suchen …"
            />
          </Field>
        )}
        {loading && <LoadingHint className="text-sm">{loading}</LoadingHint>}
        {previewError && (
          <p className="text-destructive text-sm">{previewError}</p>
        )}

        {preview && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <PartyCard heading="Bleibt bestehen" party={preview.survivor} />
              <PartyCard heading="Wird gelöscht" party={preview.dropped} />
            </div>
            <p className="text-muted-foreground text-xs">
              Bestehen bleibt der Titel mit mehr Exemplaren mit Inventarnummer,
              bei Gleichstand dieser hier.
            </p>

            {preview.autoFilled.length > 0 && (
              <p className="text-sm">
                Automatisch übernommen, weil leer:{" "}
                {preview.autoFilled
                  .map((field) => MERGE_FIELD_LABELS[field])
                  .join(", ")}
                .
              </p>
            )}

            {conflictRows.length > 0 && (
              <CompareRowsPanel
                heading={`Abweichende Werte${undecided > 0 ? ` (noch ${undecided} offen)` : ""}`}
                rows={conflictRows}
                leftActionLabel={`Wert von „${preview.survivor.title}“ behalten`}
                rightActionLabel={`Wert von „${preview.dropped.title}“ übernehmen`}
                emptyText="Alle Abweichungen entschieden."
              />
            )}

            <div className="flex flex-col gap-1 text-sm">
              <p className="font-medium">Umgehängt wird</p>
              {moves.length === 0 ? (
                <p className="text-muted-foreground">
                  Nichts außer den Stammdaten.
                </p>
              ) : (
                <ul className="text-muted-foreground list-disc pl-5">
                  {moves.map((key) => (
                    <li key={key}>
                      {preview.moves[key]} {MOVE_LABELS[key]}
                    </li>
                  ))}
                </ul>
              )}
              {preview.droppedPrivateInventoryNumbers.length > 0 && (
                <p className="text-amber-700">
                  Entfallende private Inventarnummern (Sammlungseintrag
                  doppelt):{" "}
                  {preview.droppedPrivateInventoryNumbers
                    .map(formatPrivateInventoryNumber)
                    .join(", ")}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </ActionDialog>
  );
}
