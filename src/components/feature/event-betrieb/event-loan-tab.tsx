"use client";

import { useState, type ReactNode } from "react";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CodeScanner } from "@/components/ui/code-scanner";
import { FocusModeButton } from "@/components/ui/focus-mode-button";
import { TextField } from "@/components/ui/field";
import { IdCombobox, type IdOption } from "@/components/ui/id-combobox";
import { useAction } from "@/components/ui/use-action";
import { EventLoanCandidatePicker } from "@/components/widgets/event-loan/event-loan-candidate-picker";
import { EventLoanIssueDialogs } from "@/components/widgets/event-loan/event-loan-issue-dialogs";
import {
  useEventLoanIssue,
  type IssuedTitle,
} from "@/components/widgets/event-loan/use-event-loan-issue";
import {
  EventReturnFollowUpDialog,
  useEventReturnFollowUp,
} from "@/components/widgets/event-loan/event-return-follow-up";
import { useEventLoanReturn } from "@/components/widgets/event-loan/use-event-loan-return";
import {
  EventLoanNoticeDialog,
  useEventLoanNotice,
} from "@/components/widgets/event-loan/event-loan-notice-dialog";
import { resolveEventLoanCodeAction } from "@/lib/events/event-loan-actions";

type Mode = "issue" | "return";
type Done = { mode: Mode; title: IssuedTitle };

/**
 * Verleih-Tab (#721): Scanner (sofort aktiv) plus manuelle Eingabe per Code
 * oder Titelsuche. Herausgeben/Zurücknehmen laufen über die geteilten Hooks
 * aus `widgets/event-loan/` — dieselben wie auf der Spieledetailseite.
 */
export function EventLoanTab({
  eventId,
  titleOptions,
  movementMenu,
}: {
  eventId: string | null;
  titleOptions: IdOption[];
  /** Menü „Spiele bewegen“ — auch ohne laufendes Event nutzbar. */
  movementMenu?: ReactNode;
}) {
  const [mode, setMode] = useState<Mode>("issue");
  const [code, setCode] = useState("");
  const [titleId, setTitleId] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const lookup = useAction();
  const notice = useEventLoanNotice(eventId ?? "");

  const issue = useEventLoanIssue(eventId ?? "", {
    onIssued: (title) => setDone({ mode: "issue", title }),
    confirmTarget: (target) => notice.confirm(target),
  });
  const followUp = useEventReturnFollowUp(eventId ?? "", {
    onReissued: (title) => setDone({ mode: "issue", title }),
  });
  const giveBack = useEventLoanReturn(eventId ?? "", {
    onReturned: (title, target) => {
      setDone({ mode: "return", title });
      followUp.open(target, title);
    },
  });
  const busy = lookup.pending || issue.pending || giveBack.pending;
  const error = lookup.error ?? issue.error ?? giveBack.error;

  if (!eventId) {
    return (
      <div className="flex flex-col gap-4">
        {movementMenu && <div className="flex justify-end">{movementMenu}</div>}
        <Card>
          <p className="text-muted-foreground text-sm">
            Verleih nur während des Events — Herausgeben und Zurücknehmen geht
            nur, solange das gewählte Event läuft.
          </p>
        </Card>
      </div>
    );
  }

  async function handleCode(raw: string) {
    const value = raw.trim();
    if (!value || busy) return;
    setDone(null);
    await lookup.run(async () => {
      const result = await resolveEventLoanCodeAction(value);
      const resolved = "value" in result ? result.value : undefined;
      if (!resolved) return { error: result.error ?? "Unbekannter Fehler." };
      if (resolved.kind === "unknown") {
        return { error: `Code „${value}“ wurde nicht erkannt.` };
      }
      if (resolved.kind === "title") {
        await (mode === "issue"
          ? issue.startTitle(resolved.boardGameId)
          : giveBack.startTitle(resolved.boardGameId));
        return;
      }
      const target =
        resolved.kind === "copy"
          ? { gameCopyId: resolved.gameCopyId }
          : { privateEntryId: resolved.privateEntryId };
      await (mode === "issue"
        ? issue.issue(target)
        : giveBack.giveBack(target));
    });
    setCode("");
  }

  async function handleTitle(id: string | null) {
    setTitleId(id);
    if (!id || busy) return;
    setDone(null);
    await (mode === "issue" ? issue.startTitle(id) : giveBack.startTitle(id));
    setTitleId(null);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="bg-background/95 focus-mode:top-0 sticky top-16 z-20 -my-2 flex justify-end gap-2 py-2 md:static md:my-0 md:bg-transparent md:py-0">
        {movementMenu}
        <FocusModeButton />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Verleih</CardTitle>
        </CardHeader>
        <div className="flex gap-2">
          <Button
            variant={mode === "issue" ? "default" : "outline"}
            onClick={() => setMode("issue")}
          >
            Herausgeben
          </Button>
          <Button
            variant={mode === "return" ? "default" : "outline"}
            onClick={() => setMode("return")}
          >
            Zurücknehmen
          </Button>
        </div>
        <CodeScanner
          onDetected={(text) => void handleCode(text)}
          pauseLabel={followUp.openTitle ?? notice.scanLabel}
        />
        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void handleCode(code);
          }}
        >
          <TextField
            id="event-loan-code"
            label="Code oder Nummer"
            fieldClassName="flex-1"
            placeholder="inv-12, pinv-3 oder EAN"
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
          <Button type="submit" disabled={busy || !code.trim()}>
            OK
          </Button>
        </form>
        <IdCombobox
          options={titleOptions}
          value={titleId}
          onValueChange={(id) => void handleTitle(id)}
          placeholder="Titel suchen …"
        />
        {error && <p className="text-destructive text-sm">{error}</p>}
        {done && (
          <p role="status" className="text-base font-semibold">
            {done.title.title}{" "}
            {done.mode === "issue" ? "herausgegeben" : "zurückgenommen"}.
          </p>
        )}
      </Card>
      <EventLoanNoticeDialog {...notice.dialog} />
      <EventLoanIssueDialogs issue={issue} />
      <EventReturnFollowUpDialog {...followUp.dialog} />
      <EventLoanCandidatePicker
        candidates={giveBack.openLoans}
        privateOnly={false}
        title="Welches Exemplar kommt zurück?"
        description="Offene Leihen dieses Titels."
        pending={giveBack.pending}
        error={giveBack.error}
        onPick={(candidate) => void giveBack.pick(candidate)}
        onCancel={giveBack.cancel}
      />
    </div>
  );
}
