import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { Dice5, ScanLine, Users, Tag, TriangleAlert } from "lucide-react";
import { CountAccordionCard } from "@/components/ui/count-accordion-card";
import { PageHeading } from "@/components/ui/page-heading";
import { StatTile } from "@/components/ui/stat-tile";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatDateShort } from "@/lib/utils/format";
import { SETTLEMENT_HANDOVER_HINT } from "@/lib/members/membership-state";
import type { requireMember } from "@/lib/auth/session";
import type { getInternalContent } from "@/lib/content/content";
import type { listImportantLinks } from "@/lib/links/links";
import { ActionButton } from "@/components/ui/action-button";
import { RejectHoldingDialog } from "@/components/widgets/game-holding/reject-holding-dialog";
import { scanConfirmHolding } from "@/lib/ludothek/holding-actions";
import { ImportantLinksGrid } from "@/components/widgets/important-links-grid";
import { ImportantLinksEditor } from "@/components/feature/dashboard/important-links-editor";
import { PageContainer } from "@/components/ui/page-container";
import { ZoomableThumbnail } from "@/components/ui/zoomable-thumbnail";
import { GamePageLinkButton } from "@/components/entities/game-page-link-button";

const QUICK_LINKS = [
  { href: "/ludothek", label: "Ludothek", icon: Dice5 },
  { href: "/scan", label: "Scanner", icon: ScanLine },
  { href: "/lfg", label: "Spielergesuche", icon: Users },
  { href: "/markt", label: "Marktplatz", icon: Tag },
];

type ProcessGame = {
  id: string;
  gameTitle: string;
  boardGameSlug: string;
  imageUrl: string | null;
};

export type PendingHolding = ProcessGame;

type DashboardViewProps = {
  user: Awaited<ReturnType<typeof requireMember>>["user"];
  meepleId: string;
  internalNews: Awaited<ReturnType<typeof getInternalContent>>;
  ownLoansCount: number;
  ownUnitContentsCount: number;
  /** Eigene unbestätigte Aufenthalte, mit und ohne Ausleihe (#852). */
  unconfirmedHoldings: PendingHolding[];
  /** Abgelehnte Buchungen, deren Spiel zurück bei mir liegt (#856). */
  disputes: (ProcessGame & { rejectedByName: string })[];
  ownOpenLfgCount: number;
  upcomingShiftCount: number;
  wishlistLfgCount: number;
  activeMarketListingCount: number;
  importantLinks: Awaited<ReturnType<typeof listImportantLinks>>;
  /** Admin mit `links:manage` in der aktuellen Ansicht — Abschnitt bleibt
   * dann immer sichtbar und wird inline editierbar (Pivot #110). */
  canManageLinks: boolean;
  resignationNotice: { endsAt: string; openHoldingsCount: number } | null;
  /** Ausgetreten (#537): kein Scanner, stattdessen der Abwicklungshinweis. */
  isAusgetreten: boolean;
  /** Frühestes anstehendes Event in "Helfer gesucht" oder später (#155/#676) — null blendet die Karte aus. */
  openHelperRequestEvent: { id: string; title: string } | null;
  /** Gesuchte Spiele ohne mein Niveau (#666) — 0 blendet die Karte aus. */
  wantedExplainerGamesCount: number;
  /** Eigene unbestätigte Schichten bei "Bestätigung angefragt" (#682) — 0 blendet die Karte aus. */
  unconfirmedShiftCount: number;
};

/** Zeile eines offenen Vorgangs: Spielevorschau, Link zur Detailseite (#870),
 * Text und optional die Aktionen. */
function ProcessRow({
  game,
  children,
  actions,
}: {
  game: ProcessGame;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-2.5">
      <div className="flex min-w-0 items-center gap-3">
        <ZoomableThumbnail imageUrl={game.imageUrl} title={game.gameTitle} />
        <span>{children}</span>
        <GamePageLinkButton
          boardGameSlug={game.boardGameSlug}
          gameTitle={game.gameTitle}
        />
      </div>
      {actions && <span className="flex shrink-0 gap-2">{actions}</span>}
    </li>
  );
}

/** Hinweis-Karte oben im Dashboard, die direkt zur passenden Seite führt. */
function NoticeLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="bg-primary/10 hover:bg-primary/15 rounded-md p-4 text-sm transition-colors"
    >
      {children}
    </Link>
  );
}

export function DashboardView({
  user,
  meepleId,
  internalNews,
  ownLoansCount,
  ownUnitContentsCount,
  unconfirmedHoldings,
  disputes,
  ownOpenLfgCount,
  upcomingShiftCount,
  wishlistLfgCount,
  activeMarketListingCount,
  importantLinks,
  canManageLinks,
  resignationNotice,
  isAusgetreten,
  openHelperRequestEvent,
  wantedExplainerGamesCount,
  unconfirmedShiftCount,
}: DashboardViewProps) {
  const openProcessCount = unconfirmedHoldings.length + disputes.length;

  return (
    <PageContainer className="gap-6">
      <PageHeading
        eyebrow="Angemeldet als Mitglied"
        title={`Hallo, ${user.name}`}
        description="Dein persönlicher Einstieg in den internen Bereich."
      />

      {openHelperRequestEvent && (
        <NoticeLink href="/helfer">
          Für <strong>{openHelperRequestEvent.title}</strong> werden noch Helfer
          gesucht — jetzt eintragen.
        </NoticeLink>
      )}

      {unconfirmedShiftCount > 0 && (
        <NoticeLink href="/helfer">
          <span className="flex items-center justify-between gap-3">
            Du hast Schichten, die noch bestätigt werden müssen.
            <Badge aria-label={`${unconfirmedShiftCount} unbestätigt`}>
              {unconfirmedShiftCount}
            </Badge>
          </span>
        </NoticeLink>
      )}

      {wantedExplainerGamesCount > 0 && (
        <NoticeLink href="/erklaerbaeren?filter=gesucht">
          Für <strong>{wantedExplainerGamesCount}</strong>{" "}
          {wantedExplainerGamesCount === 1 ? "Spiel werden" : "Spiele werden"}{" "}
          Erklärer gesucht — kannst du eines erklären?
        </NoticeLink>
      )}

      {resignationNotice && (
        <div className="bg-primary/10 rounded-md p-4 text-sm">
          Deine Kündigung ist vermerkt, wirksam zum {resignationNotice.endsAt}.
          {resignationNotice.openHoldingsCount > 0 && (
            <>
              {" "}
              Bei dir liegen noch {resignationNotice.openHoldingsCount}{" "}
              Vereinsspiele/-einheiten — bitte rechtzeitig zurückgeben:{" "}
              <Link
                href={`/ludothek?bei=${meepleId}&ausgeliehen=1`}
                className="link-brand font-medium"
              >
                zur Ludothek-Rückgabe
              </Link>
              , oder wende dich an den Spielewart. Nach dem Austritt kannst du
              nichts mehr selbst buchen.
            </>
          )}
        </div>
      )}

      {isAusgetreten && (
        <div className="bg-primary/10 rounded-md p-4 text-sm">
          Deine Mitgliedschaft ist beendet. {SETTLEMENT_HANDOVER_HINT}
        </div>
      )}

      {!isAusgetreten && openProcessCount > 0 && (
        <CountAccordionCard
          count={openProcessCount}
          label="Offene Vorgänge"
          icon={
            <TriangleAlert className="text-destructive size-5" aria-hidden />
          }
        >
          <ul className="flex flex-col divide-y">
            {unconfirmedHoldings.map((holding) => (
              <ProcessRow
                key={holding.id}
                game={holding}
                actions={
                  <>
                    <RejectHoldingDialog
                      holdingId={holding.id}
                      gameTitle={holding.gameTitle}
                    />
                    <ActionButton
                      refresh
                      size="sm"
                      action={scanConfirmHolding.bind(null, holding.id)}
                    >
                      Bestätigen
                    </ActionButton>
                  </>
                }
              >
                {holding.gameTitle} — Weitergabe bestätigen
              </ProcessRow>
            ))}
            {disputes.map((dispute) => (
              <ProcessRow key={dispute.id} game={dispute}>
                {dispute.gameTitle} — {dispute.rejectedByName} hat den Erhalt
                abgelehnt. Verbleib ungeklärt, der Spielewart kümmert sich.
              </ProcessRow>
            ))}
          </ul>
        </CountAccordionCard>
      )}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        <StatTile
          href={`/ludothek?bei=${meepleId}&ausgeliehen=1`}
          label="Eigene Ausleihen"
          value={ownLoansCount}
          hint="Spiele"
        />
        <StatTile
          href={`/ludothek?bei=${meepleId}`}
          label="In meinen Kartons"
          value={ownUnitContentsCount}
          hint="Spiele"
        />
        <StatTile
          href="/lfg"
          label="Offene Gesuche"
          value={ownOpenLfgCount}
          hint="von dir"
        />
        <StatTile
          href="/helfer"
          label="Anstehende Schichten"
          value={upcomingShiftCount}
          hint="eigene Zusagen"
        />
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        {wishlistLfgCount > 0 && (
          <StatTile
            href="/lfg"
            label="Gesuche zu deiner Wunschliste"
            value={wishlistLfgCount}
            hint="mit freiem Platz"
          />
        )}
        <StatTile
          href="/markt"
          label="Marktplatz-Angebote"
          value={activeMarketListingCount}
          hint="aktiv"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle>Interner Newsroom</CardTitle>
          <ul className="flex flex-col divide-y">
            {internalNews.map((item) => (
              <li
                key={item.slug}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div>
                  <p className="font-medium">{item.title}</p>
                  <p className="text-muted-foreground text-sm">
                    {item.excerpt}
                  </p>
                </div>
                <span className="bg-muted shrink-0 rounded px-2 py-1 font-mono text-xs">
                  {formatDateShort(item.date)}
                </span>
              </li>
            ))}
            {internalNews.length === 0 && (
              <li className="text-muted-foreground py-3 text-sm">
                Keine internen Beiträge.
              </li>
            )}
          </ul>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Interner Kalender</CardTitle>
            <CardDescription>
              Öffentliche und interne Termine an einem Ort.
            </CardDescription>
          </CardHeader>
          {/* #209: /dashboard/kalender entfernt (News-Konsolidierung) — /news
           * deckt Öffentlich+Intern bereits über die "Nur interne
           * anzeigen"-Checkbox ab. */}
          <Link href="/news" className="link-brand w-fit text-sm">
            Zum Vereinskalender →
          </Link>
        </Card>
      </div>

      <div className="flex flex-col gap-3">
        <h2 className="font-serif text-lg font-bold">Schnellzugriff</h2>
        <ImportantLinksGrid
          items={
            isAusgetreten
              ? QUICK_LINKS.filter((link) => link.href !== "/scan")
              : QUICK_LINKS
          }
        />
      </div>

      {(importantLinks.length > 0 || canManageLinks) && (
        <div className="flex flex-col gap-3">
          <h2 className="font-serif text-lg font-bold">Wichtige Links</h2>
          {canManageLinks ? (
            <ImportantLinksEditor links={importantLinks} />
          ) : (
            <ImportantLinksGrid
              items={importantLinks.map((link) => ({
                href: link.targetUrl,
                label: link.title,
                iconUrl: link.iconUrl ?? undefined,
                external: true,
              }))}
            />
          )}
        </div>
      )}
    </PageContainer>
  );
}
