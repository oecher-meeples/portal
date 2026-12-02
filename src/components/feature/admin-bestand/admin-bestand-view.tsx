"use client";

import { Card } from "@/components/ui/card";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search } from "lucide-react";
import { PageHeading } from "@/components/ui/page-heading";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { StatTile } from "@/components/ui/stat-tile";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Pagination } from "@/components/ui/pagination";
import { usePagination } from "@/components/ui/use-pagination";
import { useResponsivePageSize } from "@/components/ui/use-responsive-page-size";
import { StatusPill } from "@/components/ui/status-pill";
import { GameZustandPill } from "@/components/entities/game-zustand-pill";
import { LocationChainCell } from "@/components/entities/location-chain-cell";
import { CreateBoardGameDialog } from "@/components/widgets/board-game/create-board-game-dialog";
import { BulkImportBoardGamesDialog } from "@/components/widgets/board-game/bulk-import-board-games-dialog";
import { EditBoardGameDialog } from "@/components/widgets/board-game/edit-board-game-dialog";
import { GameActionsMenu } from "@/components/widgets/game-holding/game-actions-menu";
import { HardDeleteDialog } from "@/components/widgets/board-game/hard-delete-dialog";
import { MergeBoardGameDialog } from "@/components/widgets/board-game/merge-board-game-dialog";
import { matchesAdminBestandSearch } from "@/components/feature/admin-bestand/admin-bestand-search";
import { ScanSearchDialog } from "@/components/ui/scan-search-dialog";
import { BestandExportButton } from "@/components/feature/admin-bestand/bestand-export-button";
import { GameCopyQrExportButton } from "@/components/widgets/board-game/game-copy-qr-export-button";
import type { AdminBoardGameRow } from "@/lib/ludothek/admin-bestand-rows";
import type { InventoryValueSummary } from "@/lib/ludothek/game-copy-acquisition-read";
import { formatValueCents } from "@/lib/ludothek/game-copy-acquisition";
import { PageContainer } from "@/components/ui/page-container";

export type { AdminBoardGameRow } from "@/lib/ludothek/admin-bestand-rows";

type QuickFilter = "all" | "ungeprueft" | "mangel" | "nicht-erfasst";

export function AdminBestandView({
  games,
  showDeinventarised,
  defaultEan,
  defaultQuickFilter,
  canManageGames,
  canAdmin = false,
  activeLoanCount = 0,
  unconfirmedCount = 0,
  valueSummary,
}: {
  games: AdminBoardGameRow[];
  showDeinventarised: boolean;
  defaultEan?: string;
  /** Deep-link from the Admin-Dashboard-Karten (#224-Folge), z. B. `?filter=nicht-erfasst`. */
  defaultQuickFilter?: Exclude<QuickFilter, "all">;
  canManageGames: boolean;
  /** `admin:access` — Voraussetzung für „Titel löschen“ (#796). */
  canAdmin?: boolean;
  activeLoanCount?: number;
  /** Offene, unbestätigte Übergaben (#290) — Link zur Antrags-Queue. */
  unconfirmedCount?: number;
  /** Bestandswert ohne deinventarisierte Exemplare (#615). */
  valueSummary?: InventoryValueSummary;
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  /** Titel, für den „Zusammenführen mit …“ offen ist (#892). */
  const [mergeTitle, setMergeTitle] = useState<{
    id: string;
    title: string;
  } | null>(null);
  /** Titel, für den die Notfall-Löschung offen ist (#796). */
  const [deleteTitle, setDeleteTitle] = useState<{
    id: string;
    title: string;
  } | null>(null);
  const [quickFilter, setQuickFilter] = useState<QuickFilter>(
    defaultQuickFilter ?? "all",
  );

  const filtered = useMemo(() => {
    return games.filter((game) => {
      if (!matchesAdminBestandSearch(game, search)) {
        return false;
      }
      if (quickFilter === "ungeprueft" && !game.needsCompletenessCheck)
        return false;
      if (quickFilter === "mangel" && game.status !== "MAINTENANCE")
        return false;
      if (quickFilter === "nicht-erfasst" && game.zustand !== "nicht-erfasst") {
        return false;
      }
      return true;
    });
  }, [games, search, quickFilter]);

  const [pageSize, setPageSize] = useResponsivePageSize(10, 25);
  const { page, pageCount, setPage, start, end } = usePagination(
    filtered.length,
    pageSize,
  );
  const pageGames = filtered.slice(start, end);

  function toggleShowDeinventarised() {
    const url = new URL(window.location.href);
    if (showDeinventarised) {
      url.searchParams.delete("deinventarisiert");
    } else {
      url.searchParams.set("deinventarisiert", "1");
    }
    router.push(`${url.pathname}${url.search}`);
  }

  return (
    <PageContainer className="gap-6">
      <PageHeading
        eyebrow="Bestandsverwaltung"
        title="Bestand & Vollständigkeitsprüfung"
        description="Ein Datensatz pro physischem Spiel. Standort und Verantwortlichkeit ergeben sich aus dem Aufenthalt, nicht aus einem Feld."
        action={
          <div className="flex flex-wrap gap-2">
            <BulkImportBoardGamesDialog />
            <CreateBoardGameDialog defaultEan={defaultEan} />
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatTile
          label="Ausleihen"
          value={activeLoanCount}
          href="/admin/bestand/ausleihen"
        />
        <StatTile
          label="Unbestätigt"
          value={unconfirmedCount}
          href="/admin/bestand/unbestaetigt"
          urgency={unconfirmedCount > 0 ? "warning" : "success"}
        />
        {valueSummary && (
          <StatTile
            label="Bestandswert"
            value={formatValueCents(valueSummary.totalCents)}
            hint={
              valueSummary.withoutValueCount > 0
                ? `${valueSummary.withoutValueCount} Exemplare ohne Wert`
                : undefined
            }
          />
        )}
      </div>

      <div className="bg-background sticky top-24 z-10 flex flex-wrap items-center gap-3 py-2">
        <div className="relative w-full max-w-sm">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            placeholder="Spiel, EAN oder BGG-ID suchen …"
            className="pl-9"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <ScanSearchDialog onScanned={setSearch} />
        <div className="flex flex-wrap gap-2 text-sm">
          {(
            [
              ["all", "Alle"],
              ["ungeprueft", "Ungeprüft"],
              ["mangel", "Mangel"],
              ["nicht-erfasst", "Nicht erfasst"],
            ] as const
          ).map(([value, label]) => (
            <Button
              key={value}
              size="sm"
              variant={quickFilter === value ? "default" : "outline"}
              onClick={() => setQuickFilter(value)}
            >
              {label}
            </Button>
          ))}
        </div>
        <div className="ml-auto flex gap-2">
          {canManageGames && (
            <>
              <BestandExportButton />
              <GameCopyQrExportButton
                label="QR-Codes (gefiltert)"
                copies={filtered.map((game) => ({
                  id: game.id,
                  title: game.title,
                  inventoryNumber: game.inventoryNumber,
                }))}
              />
            </>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={toggleShowDeinventarised}
          >
            {showDeinventarised
              ? "Deinventarisierte ausblenden"
              : "Deinventarisierte anzeigen"}
          </Button>
        </div>
      </div>

      <Card className="gap-4">
        <div className="overflow-hidden rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Spiel</TableHead>
                <TableHead>Inv.-Nr.</TableHead>
                <TableHead>Wert</TableHead>
                <TableHead>Standort-Kette</TableHead>
                <TableHead>Zustand</TableHead>
                <TableHead>Letzte Prüfung</TableHead>
                <TableHead className="text-right"> </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageGames.map((game) => {
                const isDeinventarised = game.status === "DEINVENTARISED";
                return (
                  <TableRow
                    key={game.id}
                    className={isDeinventarised ? "opacity-60" : undefined}
                  >
                    <TableCell
                      className={
                        isDeinventarised
                          ? "font-medium line-through"
                          : "font-medium"
                      }
                    >
                      {isDeinventarised ? (
                        game.title
                      ) : (
                        <Link
                          href={`/ludothek/${game.boardGameSlug}`}
                          className="hover:underline"
                        >
                          {game.title}
                        </Link>
                      )}
                      {game.needsCompletenessCheck && (
                        <StatusPill
                          label="Prüfung offen"
                          tone="warning"
                          className="ml-2"
                        />
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {game.inventoryNumber || "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground whitespace-nowrap">
                      {game.valueCents != null
                        ? formatValueCents(game.valueCents)
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <LocationChainCell
                        responsibleName={game.responsibleName}
                        responsibleContactMeeple={game.responsibleContactMeeple}
                        unitChain={game.unitChain}
                      />
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <GameZustandPill zustand={game.zustand} />
                        {game.isUnconfirmed && (
                          <StatusPill label="unbestätigt" tone="warning" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {game.lastCheckedAt ?? "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      {isDeinventarised ? (
                        game.archivedReason && (
                          <span className="text-muted-foreground text-sm">
                            {game.archivedReason}
                          </span>
                        )
                      ) : (
                        <div className="flex justify-end gap-2">
                          <EditBoardGameDialog game={game} />
                          <GameActionsMenu
                            copyIds={[game.id]}
                            boardGameId={game.boardGameId}
                            boardGameTitle={game.title}
                            titleActions={[
                              {
                                label: "Zusammenführen mit …",
                                onSelect: () =>
                                  setMergeTitle({
                                    id: game.boardGameId,
                                    title: game.title,
                                  }),
                              },
                              ...(canAdmin
                                ? [
                                    {
                                      label: "Titel löschen",
                                      destructive: true,
                                      onSelect: () =>
                                        setDeleteTitle({
                                          id: game.boardGameId,
                                          title: game.title,
                                        }),
                                    },
                                  ]
                                : []),
                            ]}
                          />
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={7}
                    className="text-muted-foreground py-6 text-center"
                  >
                    Keine Spiele gefunden.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        <Pagination
          page={page}
          pageCount={pageCount}
          onPageChange={setPage}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          totalItems={filtered.length}
        />
      </Card>
      {mergeTitle && (
        <MergeBoardGameDialog
          key={mergeTitle.id}
          boardGameId={mergeTitle.id}
          boardGameTitle={mergeTitle.title}
          open
          onOpenChange={(open) => !open && setMergeTitle(null)}
        />
      )}
      {deleteTitle && (
        <HardDeleteDialog
          key={deleteTitle.id}
          kind="title"
          id={deleteTitle.id}
          title={deleteTitle.title}
          open
          onOpenChange={(open) => !open && setDeleteTitle(null)}
        />
      )}
    </PageContainer>
  );
}
