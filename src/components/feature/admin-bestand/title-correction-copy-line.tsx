"use client";

import { useState } from "react";
import { ChevronDown, MoreVertical } from "lucide-react";
import type { RuleBookLanguage } from "@prisma/client";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { StatusPill } from "@/components/ui/status-pill";
import { useAction } from "@/components/ui/use-action";
import { DeinventoriseBoardGameDialog } from "@/components/widgets/board-game/deinventorise-board-game-dialog";
import { EditBoardGameExemplarDialog } from "@/components/widgets/board-game/edit-board-game-exemplar-dialog";
import {
  BggVersionsNotice,
  EditionSelect,
  germanFirst,
  useUnsavedBggVersions,
  type EditionChoice,
} from "@/components/widgets/board-game/edition-select";
import { versionInputFromBgg } from "@/lib/ludothek/board-game-versions";
import { updateGameCopy, type GameCopyInput } from "@/lib/ludothek/game-copies";
import { parseInventoryNumber } from "@/lib/ludothek/game-copy-inventory-number";
import { handleScanEnter } from "@/components/ui/scan-enter";
import { shortenScannedText } from "@/lib/short-id/short-id";
import { RULE_BOOK_LANGUAGE_LABELS } from "@/lib/ludothek/language-dependence";
import { formatPrivateInventoryNumber } from "@/lib/ludothek/private-inventory-number";
import type {
  CorrectionCopy,
  CorrectionPrivateCopy,
  CorrectionRow,
} from "@/lib/ludothek/title-corrections";
import { cn } from "@/lib/utils/cn";

const LINE_CLASS =
  "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_1.75rem] items-center gap-2 py-2 tabular-nums sm:grid-cols-[7.75rem_4.5rem_minmax(0,2.2fr)_minmax(0,1fr)_1.75rem]";
const WARN_CLASS = "border-amber-500";

const LANGUAGES = Object.keys(RULE_BOOK_LANGUAGE_LABELS) as RuleBookLanguage[];

const languageText = (languages: RuleBookLanguage[]) =>
  languages.map((language) => RULE_BOOK_LANGUAGE_LABELS[language]).join(", ");

const versionLabel = (row: CorrectionRow, versionId: string | null) =>
  row.versions.find((version) => version.id === versionId)?.label;

type Save = (input: GameCopyInput) => void;

function Missing({ label }: { label: string }) {
  return <StatusPill label={label} tone="warning" className="w-fit" />;
}

/** Private Exemplare stammen aus BGG und sind hier nur lesbar (#1012). */
export function PrivateCopyLine({
  row,
  copy,
}: {
  row: CorrectionRow;
  copy: CorrectionPrivateCopy;
}) {
  return (
    <li className={LINE_CLASS}>
      <StatusPill label="Privatexemplar" tone="neutral" className="w-fit" />
      <span>{formatPrivateInventoryNumber(copy.privateInventoryNumber)}</span>
      <span className="text-muted-foreground col-span-2 sm:col-span-1">
        {versionLabel(row, copy.versionId) ?? "Ohne Version"}
      </span>
    </li>
  );
}

/** Eine fehlende Nummer nachtragen — mit Rückfrage, weil unumkehrbar (#1012). */
function InventoryNumberInput({ save }: { save: Save }) {
  const [draft, setDraft] = useState("");

  function commit() {
    const code = shortenScannedText(draft.trim());
    const inventoryNumber = parseInventoryNumber(code);
    if (inventoryNumber === null) return;
    const question = `Inventarnummer ${code} vergeben? Danach kann sie nur noch ein Admin ändern.`;
    if (window.confirm(question)) save({ inventoryNumber });
  }

  return (
    <Input
      aria-label="Inventarnummer"
      inputMode="numeric"
      placeholder="Nummer"
      className={WARN_CLASS}
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={(event) =>
        handleScanEnter(event, (text) => setDraft(shortenScannedText(text)))
      }
      onBlur={commit}
    />
  );
}

/** Versions-Auswahl in der Zeile. BGG-Versionen werden erst beim Anfassen
 * geladen — sonst fragte der globale Bearbeiten-Modus BGG für jeden Titel. */
function VersionPicker({
  row,
  copy,
  save,
  onManual,
}: {
  row: CorrectionRow;
  copy: CorrectionCopy;
  save: Save;
  onManual: () => void;
}) {
  const [wanted, setWanted] = useState(false);
  const { versions, loading, notice, retryIfFailed } = useUnsavedBggVersions(
    wanted ? row.id : null,
  );

  function select(choice: EditionChoice) {
    if (choice.kind === "manual") return onManual();
    if (choice.kind === "none") return save({ edition: null });
    if (choice.kind === "existing") {
      return save({ edition: { versionId: choice.id } });
    }
    save({ edition: { version: versionInputFromBgg(choice.version) } });
  }

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <EditionSelect
        aria-label="Version"
        value={copy.versionId ?? ""}
        options={row.versions}
        bggVersions={germanFirst(versions)}
        onSelect={select}
        bggNotice={notice}
        onFocus={() => {
          setWanted(true);
          retryIfFailed();
        }}
        className={cn("w-full min-w-0", !copy.versionId && WARN_CLASS)}
      />
      <BggVersionsNotice loading={loading} notice={notice} />
    </div>
  );
}

/** Regelheft-Sprachen als Mehrfachauswahl; gespeichert beim Schließen. */
function LanguagePicker({ copy, save }: { copy: CorrectionCopy; save: Save }) {
  const [draft, setDraft] = useState<RuleBookLanguage[] | null>(null);
  const selected = draft ?? copy.ruleBookLanguages;

  function handleOpenChange(open: boolean) {
    if (open) return setDraft(copy.ruleBookLanguages);
    const changed =
      draft !== null &&
      languageText(draft) !== languageText(copy.ruleBookLanguages);
    if (changed) save({ ruleBookLanguages: draft });
    setDraft(null);
  }

  return (
    <DropdownMenu onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            aria-label="Regelheft-Sprachen"
            className={cn(
              "min-w-0 justify-between",
              selected.length === 0 && WARN_CLASS,
            )}
          >
            <span className="truncate">
              {languageText(selected) || "Keine Sprache"}
            </span>
            <ChevronDown className="size-4" />
          </Button>
        }
      />
      <DropdownMenuContent align="start" className="w-auto">
        {LANGUAGES.map((language) => (
          <DropdownMenuCheckboxItem
            key={language}
            checked={selected.includes(language)}
            onCheckedChange={(checked) =>
              setDraft(
                LANGUAGES.filter((entry) =>
                  entry === language ? checked : selected.includes(entry),
                ),
              )
            }
          >
            {RULE_BOOK_LANGUAGE_LABELS[language]}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ClubCopyLine({
  row,
  copy,
  editing,
}: {
  row: CorrectionRow;
  copy: CorrectionCopy;
  editing: boolean;
}) {
  const [dialog, setDialog] = useState<"edit" | "remove" | "version" | null>(
    null,
  );
  const { run, error } = useAction();
  const save: Save = (input) => void run(() => updateGameCopy(copy.id, input));
  const name =
    copy.inventoryNumber === null
      ? "ohne Inventarnummer"
      : `inv-${copy.inventoryNumber}`;
  const closeDialog = (open: boolean) => {
    if (!open) setDialog(null);
  };

  return (
    <li className={LINE_CLASS}>
      <StatusPill label="Vereinsbestand" tone="info" className="w-fit" />
      {copy.inventoryNumber !== null ? (
        <span>inv-{copy.inventoryNumber}</span>
      ) : editing ? (
        <InventoryNumberInput save={save} />
      ) : (
        <Missing label="inv fehlt" />
      )}
      {editing ? (
        <VersionPicker
          row={row}
          copy={copy}
          save={save}
          onManual={() => setDialog("version")}
        />
      ) : copy.versionId ? (
        <span className="min-w-0">{versionLabel(row, copy.versionId)}</span>
      ) : (
        <Missing label="Version fehlt" />
      )}
      {editing ? (
        <LanguagePicker copy={copy} save={save} />
      ) : copy.ruleBookLanguages.length > 0 ? (
        <span>{languageText(copy.ruleBookLanguages)}</span>
      ) : (
        <Missing label="Sprache fehlt" />
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="icon-sm"
              // Schmal: oben rechts neben Kennzeichen und Nummer.
              className="col-start-3 row-start-1 sm:col-start-auto sm:row-start-auto"
            >
              <MoreVertical className="size-4" />
              <span className="sr-only">Aktionen für Exemplar {name}</span>
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-auto">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Exemplar</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => setDialog("edit")}>
              Bearbeiten
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setDialog("remove")}>
              Deinventarisieren
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {error && (
        <p className="text-destructive col-span-full text-xs">{error}</p>
      )}
      {/* Außerhalb des Menüs, sonst hängt es die Dialoge beim Schließen aus. */}
      {dialog === "remove" && (
        <DeinventoriseBoardGameDialog
          gameId={copy.id}
          gameTitle={`${row.title} (${name})`}
          open
          onOpenChange={closeDialog}
        />
      )}
      {(dialog === "edit" || dialog === "version") && (
        <EditBoardGameExemplarDialog
          copyId={copy.id}
          boardGameId={row.id}
          condition={copy.condition}
          ruleBookLanguages={copy.ruleBookLanguages}
          inventoryNumber={copy.inventoryNumber}
          valueCents={copy.valueCents}
          acquiredOn={copy.acquiredOn}
          versionId={copy.versionId}
          displayLanguage={copy.displayLanguage}
          startWithNewEdition={dialog === "version"}
          open
          onOpenChange={closeDialog}
        />
      )}
    </li>
  );
}
