import Link from "next/link";
import { renderCatalogTitle } from "./render-catalog-title";
import { Plus, Tag } from "lucide-react";
import { prisma } from "@/lib/utils/prisma";
import { Button } from "@/components/ui/button";
import { CreateLfgDialog } from "@/components/feature/lfg/create-lfg-dialog";
import { CreateMarketListingDialog } from "@/components/feature/markt/create-market-listing-dialog";
import type { GameTitleAction } from "@/components/feature/ludothek/game-title-actions";
import { getSessionTier, hasPermissionInCurrentView } from "@/lib/auth/session";
import { getCurrentUser } from "@/lib/auth/server";
import { hasPermission } from "@/lib/auth/permissions";
import { hasEventLoanAccess } from "@/lib/events/event-permission";
import { getCurrentMeeple } from "@/lib/members/meeples";
import { toPublicGame } from "@/lib/ludothek/browser";
import { listDistinctMechanics } from "@/lib/ludothek/browser-options";
import { buildLudothekGames } from "@/lib/ludothek/query";
import { buildPrivateLudothekGames } from "@/lib/ludothek/private-collection";
import { findExpansionAssignmentOptions } from "@/lib/ludothek/board-games";
import { toContactDialogMeeple, meepleEmail } from "@/lib/members/contact";
import { getExplainersForGame } from "@/lib/explainer/queries";
import { getOpenLfgPostsForBoardGame } from "@/lib/content/lfg";
import { findSharedCollectionMeeples } from "@/lib/ludothek/shared-collection-meeples";
import { WantToPlayButton } from "@/components/feature/ludothek/want-to-play-button";
import { findCurrentEvent } from "@/lib/events/upcoming";
import { loadEventLoanButtonState } from "@/lib/events/event-loan-detail";
import { eventLoanTitleAction } from "@/components/feature/ludothek/event-loan-title-actions";
import { getGuestCopyAvailability } from "@/lib/events/guest-area";
import { loadBoardGameTraitTextsByTrait } from "@/lib/ludothek/board-game-trait-texts";
import { GameDetailView } from "@/components/feature/ludothek/game-detail-view";
import {
  EMPTY_COPY_HISTORY,
  loadCopyHistories,
} from "@/lib/ludothek/copy-history";
import { GameCopyQuickActions } from "@/components/widgets/game-holding/game-copy-quick-actions";
import {
  findOwnOpenHoldings,
  type OwnOpenHolding,
} from "@/lib/ludothek/own-holdings";
import { findGameCopyAcquisitions } from "@/lib/ludothek/game-copy-acquisition-read";

/**
 * Spiele-Detailseite, geteilt von `/ludothek/[slug]` und
 * `/ludothek/[slug]/[copySlug]` (#548) — Letztere übergibt das per QR-Code
 * vorausgewählte Exemplar, das dann oben eine Quick-Actions-Leiste bekommt
 * und im Exemplare-Bereich hervorgehoben ist. Liegt neben den Routen statt
 * in `components/feature/`, weil sie Dialoge aus `feature/lfg` und
 * `feature/markt` komponiert (kein Cross-Feature-Import).
 */
export async function renderGameDetail(slug: string, selectedCopyId?: string) {
  const tier = await getSessionTier();
  const user = await getCurrentUser();
  // "internal" braucht mehr als nur eingeloggt zu sein — eine "Ausgetreten"-
  // Rolle (#332) verliert das Recht, während sie noch eingeloggt bleibt.
  const internal =
    tier !== "gast" &&
    (user ? await hasPermission(user.id, "ludothek:view") : false);
  // Vorgezogen (statt erst kurz vor dem Render): die Historien unten
  // brauchen es schon — Kontroll-Historie nur für `games:manage` (#599),
  // 6-Hex-Suffix anonymisierter Alt-Meeples (#364).
  const canManageGames =
    !!user && (await hasPermissionInCurrentView(user.id, "games:manage"));

  // #526: nur die Exemplare dieses Titels, nicht der Gesamtbestand. One
  // title can have several physical copies (same boardGameSlug) — the
  // header/description render from the first copy, `copies` carries every
  // one of them for the exemplar table/card (#121/#122).
  let copies = await buildLudothekGames({ where: { boardGame: { slug } } });

  // Privatbesitz-Titel bekommen dieselbe Detailseite wie Vereinsspiele
  // (#255-Folge) — nur intern erreichbar, unabhängig vom "Auch Privatbesitz
  // anzeigen"-Filter der Übersichtsseite (das ist ein reiner Browse-Filter,
  // ein direkter Link muss trotzdem funktionieren). Für Gäste nie geladen,
  // und nur bei einem Vereins-Fehltreffer nachgeladen — kein Extra-Query auf
  // jeder normalen Detailseite.
  if (copies.length === 0 && internal) {
    copies = await buildPrivateLudothekGames({ boardGameSlug: slug });
  }

  const game = copies[0];
  if (!game) return renderCatalogTitle(slug, internal);

  const traitTexts = await loadBoardGameTraitTextsByTrait();
  const selected = selectedCopyId
    ? copies.find((copy) => copy.id === selectedCopyId && !copy.isPrivate)
    : undefined;

  if (!internal) {
    const currentEvent = await findCurrentEvent();
    const availability = await getGuestCopyAvailability(
      copies.map((c) => ({ id: c.id, zustand: c.zustand })),
      currentEvent?.id ?? null,
    );
    return (
      <GameDetailView
        game={toPublicGame(game)}
        bggId={game.bggId}
        availability={availability}
        traitTexts={traitTexts}
        selectedCopy={
          selected?.inventoryNumber != null && (
            <GameCopyQuickActions
              inventoryNumber={selected.inventoryNumber}
              boardGameId={game.boardGameId}
              boardGameTitle={game.title}
              canManageGames={false}
            />
          )
        }
      />
    );
  }

  // Merged Exemplare-Bereich (Plan-Schritt 6): Historien je Exemplar (#599).
  const historyByCopyId = await loadCopyHistories(
    copies.map((c) => c.id),
    canManageGames,
  );

  // Names come straight from `buildLudothekGames()` — only the contact links
  // (mail/telegram) for the responsible person's `ContactDialog` need their
  // own lookup here.
  const responsibleIds = [
    ...new Set(
      copies
        .map((c) => c.responsibleMeepleId)
        .filter((id): id is string => id !== null),
    ),
  ];
  const responsibleMeeples = responsibleIds.length
    ? await prisma.meeple.findMany({
        where: { id: { in: responsibleIds } },
        select: {
          id: true,
          member: { select: { email: true, slug: true } },
          telegramHandle: true,
          signalHandle: true,
          discordHandle: true,
          address: true,
          shareAddress: true,
          profilePictureUrl: true,
          profilePictureVisibility: true,
        },
      })
    : [];
  // Viewer ist hier immer "meeple" — Ludothek-Standortdaten sind member-only
  // (siehe `toPublicGame()`).
  const contactMeepleById = new Map(
    responsibleMeeples.map((m) => [
      m.id,
      toContactDialogMeeple(
        { ...m, email: meepleEmail(m) },
        { kind: "meeple" },
      ),
    ]),
  );
  const currentMeeple = await getCurrentMeeple();
  const ownHoldings = currentMeeple
    ? await findOwnOpenHoldings(
        copies.map((copy) => copy.id),
        currentMeeple.id,
      )
    : new Map<string, OwnOpenHolding>();
  const eventLoanAction = eventLoanTitleAction(
    await loadEventLoanButtonState({
      copies,
      selectedCopyId: selected?.id,
      canEventGames:
        !!user &&
        !!currentMeeple &&
        (await hasEventLoanAccess({
          userId: user.id,
          meepleId: currentMeeple.id,
        })),
    }),
  );
  // Wert/„Erhalten am" nur für `games:manage` (#615) — gar nicht erst laden,
  // damit sie nie in den Client-Props anderer Sessions landen.
  const acquisitionByCopyId = canManageGames
    ? await findGameCopyAcquisitions(
        copies.filter((copy) => !copy.isPrivate).map((copy) => copy.id),
      )
    : new Map();
  const copyRows = copies.map((copy) => ({
    id: copy.id,
    zustand: copy.zustand,
    unitChain: copy.unitChain,
    responsibleName: copy.responsibleName,
    responsibleContactMeeple: copy.responsibleMeepleId
      ? (contactMeepleById.get(copy.responsibleMeepleId) ?? null)
      : null,
    isUnconfirmed: copy.isUnconfirmed,
    condition: copy.condition,
    ruleBookLanguages: copy.ruleBookLanguages,
    inventoryNumber: copy.inventoryNumber,
    versionId: copy.versionId ?? null,
    publisher: copy.publisher,
    isMine:
      currentMeeple !== null && copy.responsibleMeepleId === currentMeeple.id,
    isPassOnly: ownHoldings.get(copy.id)?.isPassOnly ?? false,
    ownUnconfirmedHoldingId: ownHoldings.get(copy.id)?.isUnconfirmed
      ? ownHoldings.get(copy.id)!.holdingId
      : null,
    history: historyByCopyId.get(copy.id) ?? EMPTY_COPY_HISTORY,
    isPrivate: copy.isPrivate,
    acquisition: acquisitionByCopyId.get(copy.id) ?? null,
  }));

  // Representative location for each linked base game/expansion (#121) —
  // best-effort: a linked title with several copies shows its first one.
  const linkedRefIds = [
    ...game.baseGames.map((g) => g.id),
    ...game.expansions.map((g) => g.id),
  ];
  const relatedGames =
    linkedRefIds.length > 0
      ? await buildLudothekGames({
          where: { boardGameId: { in: linkedRefIds } },
        })
      : [];
  const relatedLocationChains = Object.fromEntries(
    linkedRefIds.map((id) => [
      id,
      relatedGames.find((g) => g.boardGameId === id)?.locationChain ?? "",
    ]),
  );

  const [explainerEntries, openLfgPosts, wantToPlay, forTrade] =
    await Promise.all([
      getExplainersForGame(game.boardGameId),
      getOpenLfgPostsForBoardGame(game.boardGameId),
      findSharedCollectionMeeples(game.boardGameId, "wantToPlay"),
      findSharedCollectionMeeples(game.boardGameId, "forTrade"),
    ]);
  // Wer in der Liste steht (manuell oder per BGG-Import), kann sich wieder
  // austragen; alle anderen können sich eintragen.
  const ownMark = wantToPlay.some(
    (meeple) => meeple.meepleId === currentMeeple?.id,
  );
  const wantToPlayAction = currentMeeple ? (
    <WantToPlayButton boardGameId={game.boardGameId} marked={ownMark} />
  ) : undefined;
  const myLevel =
    explainerEntries.find((entry) => entry.meepleId === currentMeeple?.id)
      ?.level ?? null;

  const linkedIds = new Set([
    ...game.baseGames.map((g) => g.id),
    ...game.expansions.map((g) => g.id),
    game.boardGameId,
  ]);
  const expansionAssignment = canManageGames
    ? {
        options: await findExpansionAssignmentOptions(game.kind, [
          ...linkedIds,
        ]),
      }
    : undefined;
  // Vorschläge über den ganzen Bestand — nur für Spielewarte geladen, die
  // die Mechaniken bearbeiten können (#526).
  const mechanicsOptions = canManageGames
    ? listDistinctMechanics(await buildLudothekGames())
    : undefined;
  const titleEdit = canManageGames
    ? {
        boardGameId: game.boardGameId,
        title: game.title,
        secondaryTitle: game.secondaryTitle,
        eans: game.eans,
        kind: game.kind,
        bggId: game.bggId,
        minPlayers: game.minPlayers,
        maxPlayers: game.maxPlayers,
        playTimeMinutes: game.playTimeMinutes,
        weight: game.weight,
        averageRating: game.averageRating,
        imageUrl: game.imageUrl,
        description: game.description,
        mechanics: game.mechanics,
        categories: game.categories,
        explainerVideoUrl: game.explainerVideoUrl,
        languageDependence: game.languageDependence,
        publisher: game.publisher,
        author: game.author,
        illustrator: game.illustrator,
        yearPublished: game.yearPublished,
        editionLanguages: game.editionLanguages,
        traits: game.traits,
        notes: game.notes,
      }
    : undefined;

  const createLfgAction: GameTitleAction = {
    key: "create-lfg",
    label: "Spielergesuch eröffnen",
    icon: <Plus />,
    node: (
      <CreateLfgDialog
        trigger={
          <Button variant="outline" size="sm" className="gap-1.5">
            <Plus className="size-4" />
            Spielergesuch eröffnen
          </Button>
        }
        defaultGameTitle={game.title}
        defaultBoardGameId={game.boardGameId}
        defaultMaxParticipants={game.maxPlayers ?? undefined}
      />
    ),
  };

  // Existiert bereits (mind.) eine Marktplatz-Anzeige für diesen Titel,
  // verlinkt der Button auf die vorgefilterte Übersicht statt auf eine
  // einzelne Anzeige (#278-Folge) — bei mehreren Exemplaren/Anzeigen sollen
  // alle sichtbar sein, nicht nur die zuletzt angelegte.
  const hasActiveMarketListing = await prisma.marketListing.findFirst({
    where: { boardGameId: game.boardGameId },
    select: { id: true },
  });
  const marketHref = `/markt?suche=${encodeURIComponent(game.title)}`;
  const marketListingAction: GameTitleAction = hasActiveMarketListing
    ? {
        key: "market",
        label: "Wird gerade verkauft",
        icon: <Tag />,
        href: marketHref,
        node: (
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            render={<Link href={marketHref} />}
          >
            <Tag className="size-4" />
            Wird gerade verkauft
          </Button>
        ),
      }
    : {
        key: "market",
        label: "Verkaufen",
        icon: <Tag />,
        node: (
          <CreateMarketListingDialog
            trigger={
              <Button variant="outline" size="sm" className="gap-1.5">
                <Tag className="size-4" />
                Verkaufen
              </Button>
            }
            initialTitle={game.title}
            boardGameId={game.boardGameId}
          />
        ),
      };

  return (
    <GameDetailView
      game={toPublicGame(game)}
      bggId={game.bggId}
      explainer={{ entries: explainerEntries, myLevel }}
      expansionAssignment={expansionAssignment}
      titleEdit={titleEdit}
      mechanicsOptions={mechanicsOptions}
      relatedLocationChains={relatedLocationChains}
      copies={copyRows}
      canManageGames={canManageGames}
      openLfgPosts={openLfgPosts}
      wantToPlay={wantToPlay}
      wantToPlayAction={wantToPlayAction}
      forTrade={forTrade}
      createLfgAction={createLfgAction}
      marketListingAction={marketListingAction}
      eventLoanAction={eventLoanAction ?? undefined}
      traitTexts={traitTexts}
      selectedCopyId={selected?.id}
      selectedCopy={
        selected?.inventoryNumber != null && (
          <GameCopyQuickActions
            inventoryNumber={selected.inventoryNumber}
            copy={{
              id: selected.id,
              zustand: selected.zustand,
              locationChain: selected.locationChain,
              condition: selected.condition,
              ruleBookLanguages: selected.ruleBookLanguages,
              inventoryNumber: selected.inventoryNumber,
              versionId: selected.versionId ?? null,
              ...acquisitionByCopyId.get(selected.id),
              isUnconfirmed: selected.isUnconfirmed,
              isPassOnly: ownHoldings.get(selected.id)?.isPassOnly ?? false,
              isMine:
                currentMeeple !== null &&
                selected.responsibleMeepleId === currentMeeple.id,
            }}
            boardGameId={game.boardGameId}
            boardGameTitle={game.title}
            canManageGames={canManageGames}
          />
        )
      }
    />
  );
}
