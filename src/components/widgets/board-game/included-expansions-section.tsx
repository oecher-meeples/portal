"use client";

import { useEffect, useState } from "react";
import { LoadingHint } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { useAction } from "@/components/ui/use-action";
import {
  loadCopyExpansionOptions,
  setCopyExpansion,
  type CopyExpansionOption,
} from "@/lib/ludothek/copy-expansions";

type Loaded = { options: CopyExpansionOption[]; bggError: string | null };

/**
 * Ein Schalter je Erweiterung: liegt sie in der Schachtel dieses
 * Basisspiel-Exemplars (#1068)? Wirkt sofort, unabhängig vom Speichern des
 * Dialogs. Ohne Erweiterungen erscheint nichts.
 */
export function IncludedExpansionsSection({ copyId }: { copyId: string }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const { run, pending, error } = useAction({ refresh: true });

  /** Hochzählen lädt die Schalterstellungen neu. */
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadCopyExpansionOptions(copyId)
      .then((result) => {
        if (cancelled) return;
        if (result.success) setLoaded(result);
        setFailed(!result.success);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [copyId, revision]);

  if (failed) {
    return (
      <p className="text-destructive text-sm">
        Die Erweiterungen konnten nicht geladen werden.
      </p>
    );
  }
  if (!loaded) {
    return <LoadingHint>Erweiterungen werden geladen …</LoadingHint>;
  }
  if (loaded.options.length === 0 && !loaded.bggError) return null;

  async function toggle(option: CopyExpansionOption, included: boolean) {
    if (await run(() => setCopyExpansion(copyId, option, included))) {
      setRevision((current) => current + 1);
    }
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">
        Diese Erweiterungen sind in dem Basisspiel enthalten
      </legend>
      <ul className="flex max-h-48 flex-col gap-2 overflow-y-auto pr-1">
        {loaded.options.map((option) => (
          <li key={option.expansionId ?? `bgg:${option.bggId}`}>
            <label className="flex items-center gap-2 text-sm">
              <Switch
                checked={option.included}
                disabled={pending}
                onCheckedChange={(checked) => toggle(option, checked)}
              />
              {option.title}
            </label>
          </li>
        ))}
      </ul>
      {pending && <p className="text-muted-foreground text-sm">Speichere …</p>}
      {(error ?? loaded.bggError) && (
        <p className="text-destructive text-sm">{error ?? loaded.bggError}</p>
      )}
    </fieldset>
  );
}
