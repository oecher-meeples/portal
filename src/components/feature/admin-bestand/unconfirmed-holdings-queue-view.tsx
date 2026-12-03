"use client";

import { useState } from "react";
import { cardVariants } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeading } from "@/components/ui/page-heading";
import { ActionButton } from "@/components/ui/action-button";
import { ZoomableThumbnail } from "@/components/ui/zoomable-thumbnail";
import { GamePageLinkButton } from "@/components/entities/game-page-link-button";
import { PillToggle } from "@/components/ui/pill-toggle";
import { SearchInput } from "@/components/ui/search-input";
import { StatusPill } from "@/components/ui/status-pill";
import { ContactPersonLine } from "@/components/entities/contact-person";
import { confirmHoldingForGamesManager } from "@/lib/ludothek/holding-actions";
import { formatDatePlain } from "@/lib/utils/format";
import type { UnconfirmedHoldingRow } from "@/lib/ludothek/unconfirmed-holdings-queue";

type KindFilter = "loan" | "pass";

const KIND_LABELS: Record<KindFilter, string> = {
  loan: "Mit Ausleihe",
  pass: "Ohne Ausleihe",
};
const KIND_OPTIONS = (["loan", "pass"] as const).map((value) => ({
  value,
  label: KIND_LABELS[value],
}));

const kindOf = (row: UnconfirmedHoldingRow): KindFilter =>
  row.isLoan ? "loan" : "pass";

/** Spielewart-Antrags-Queue für offene, unbestätigte Übergaben (#290) — jede
 * Zeile bestätigt direkt per `confirmHoldingForGamesManager()`, ohne dass die
 * empfangende Person selbst tätig werden muss. */
export function UnconfirmedHoldingsQueueView({
  rows,
}: {
  rows: UnconfirmedHoldingRow[];
}) {
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<KindFilter | null>(null);

  const term = search.trim().toLowerCase();
  const visible = rows.filter(
    (row) =>
      (!term || row.gameTitle.toLowerCase().includes(term)) &&
      (!kind || kindOf(row) === kind),
  );

  return (
    <PageContainer className="gap-4">
      <PageHeading
        eyebrow="Bestandsverwaltung"
        title="Unbestätigte Übergaben"
        description="Offene Weitergaben, mit und ohne Ausleihe, die die empfangende Person noch nicht bestätigt hat — als Spielewart kannst du sie direkt freigeben."
      />

      {rows.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Aktuell keine offenen unbestätigten Übergaben.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Spiel suchen …"
              className="w-full max-w-sm"
            />
            <PillToggle
              ariaLabel="Nach Art filtern"
              options={KIND_OPTIONS}
              value={kind}
              // Erneutes Antippen wählt ab: ohne Filter erscheinen beide.
              onChange={(next) => setKind(next === kind ? null : next)}
            />
          </div>
          {visible.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Kein Treffer für Suche und Filter.
            </p>
          ) : (
            <ul className={cn(cardVariants({ size: "flush" }), "divide-y")}>
              {visible.map((row) => (
                <QueueRow key={row.id} row={row} />
              ))}
            </ul>
          )}
        </>
      )}
    </PageContainer>
  );
}

function QueueRow({ row }: { row: UnconfirmedHoldingRow }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
      <div className="flex min-w-0 items-center gap-3">
        <ZoomableThumbnail imageUrl={row.imageUrl} title={row.gameTitle} />
        <div className="flex min-w-0 flex-col items-start gap-0.5">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{row.gameTitle}</span>
            <GamePageLinkButton
              boardGameSlug={row.boardGameSlug}
              gameTitle={row.gameTitle}
            />
            <StatusPill
              label={KIND_LABELS[kindOf(row)]}
              tone={row.isLoan ? "info" : "neutral"}
            />
          </span>
          <ContactPersonLine label="Empfänger:" person={row.recipient} />
          <ContactPersonLine label="Gebucht von" person={row.recordedBy} />
          <span className="text-muted-foreground text-xs">
            seit {formatDatePlain(row.startedAt)}
          </span>
        </div>
      </div>
      <ActionButton
        refresh
        size="sm"
        action={confirmHoldingForGamesManager.bind(null, row.id)}
      >
        Bestätigen
      </ActionButton>
    </li>
  );
}
