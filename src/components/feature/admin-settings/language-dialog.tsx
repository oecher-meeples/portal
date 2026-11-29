"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ActionDialog } from "@/components/ui/action-dialog";
import { useAction } from "@/components/ui/use-action";
import { SettingsCardButton } from "@/components/feature/admin-settings/settings-card-button";
import { MAX_LANGUAGE_NAME_LENGTH } from "@/lib/members/language-name";
import type { LanguageRow } from "@/lib/members/languages";
import {
  createLanguage,
  deleteLanguage,
  loadLanguages,
  renameLanguage,
} from "@/components/feature/admin-settings/language-actions";

function DeleteLanguageButton({
  language,
  onDeleted,
}: {
  language: LanguageRow;
  onDeleted: () => void;
}) {
  return (
    <ActionDialog
      trigger={
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`„${language.name}“ löschen`}
        >
          <Trash2 />
        </Button>
      }
      title={`„${language.name}“ löschen?`}
      description={
        language.meepleCount === 0
          ? "Die Sprache wird aus der Auswahlliste entfernt."
          : `${language.meepleCount} ${
              language.meepleCount === 1 ? "Meeple hat" : "Meeple haben"
            } diese Sprache angegeben — der Eintrag wird bei ihnen mit gelöscht.`
      }
      submitLabel="Löschen"
      submitVariant="destructive"
      action={async () => {
        const result = await deleteLanguage(language.id);
        onDeleted();
        return result;
      }}
    />
  );
}

function LanguageRowEditor({
  language,
  onChanged,
}: {
  language: LanguageRow;
  onChanged: () => void;
}) {
  const [name, setName] = useState(language.name);
  const { run, pending, error } = useAction({ refresh: false });

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5">
        <Input
          value={name}
          maxLength={MAX_LANGUAGE_NAME_LENGTH}
          aria-label={`Name von „${language.name}“`}
          onChange={(event) => setName(event.target.value)}
          onBlur={async () => {
            if (name.trim() && name !== language.name) {
              if (await run(() => renameLanguage(language.id, name))) {
                onChanged();
              } else {
                setName(language.name);
              }
            }
          }}
          className="max-w-48"
        />
        <span className="text-muted-foreground text-xs">
          {language.meepleCount} Meeple
        </span>
        <DeleteLanguageButton language={language} onDeleted={onChanged} />
      </div>
      {pending && <p className="text-muted-foreground text-xs">Speichere…</p>}
      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  );
}

function LanguageManagement() {
  const [languages, setLanguages] = useState<LanguageRow[] | null>(null);
  const [newName, setNewName] = useState("");
  const {
    run: runCreate,
    pending: creating,
    error: createError,
  } = useAction({ refresh: false });

  useEffect(() => {
    let cancelled = false;
    loadLanguages().then((loaded) => {
      if (!cancelled) setLanguages(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function reload() {
    setLanguages(await loadLanguages());
  }

  async function handleCreate() {
    if (!newName.trim()) return;
    if (await runCreate(() => createLanguage(newName))) {
      setNewName("");
      await reload();
    }
  }

  if (languages === null) {
    return <p className="text-muted-foreground text-sm">Lade…</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      {languages.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Noch keine Sprachen angelegt.
        </p>
      ) : (
        <div className="flex max-h-80 flex-col gap-2 overflow-y-auto">
          {languages.map((language) => (
            <LanguageRowEditor
              key={language.id}
              language={language}
              onChanged={reload}
            />
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 border-t pt-4">
        <Input
          placeholder="Neue Sprache"
          value={newName}
          maxLength={MAX_LANGUAGE_NAME_LENGTH}
          onChange={(event) => setNewName(event.target.value)}
          className="max-w-48"
        />
        <Button
          variant="outline"
          size="sm"
          disabled={creating || !newName.trim()}
          onClick={handleCreate}
        >
          <Plus className="size-3.5" />
          Hinzufügen
        </Button>
      </div>
      {createError && <p className="text-destructive text-sm">{createError}</p>}
    </div>
  );
}

/** Sprachen-Verwaltung in /admin/einstellungen (#717) — anlegen, umbenennen,
 * löschen (Cascade auf die Meeple-Angaben). Auswahlliste im Profil und
 * Anzeige bei den Erklärbären hängen daran. */
export function LanguageDialog({ count }: { count: number }) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <SettingsCardButton
            title="Sprachen"
            description="Sprachen verwalten, die Meeple angeben können."
            badge={{ count }}
          />
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sprachen</DialogTitle>
        </DialogHeader>
        <LanguageManagement />
        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  );
}
