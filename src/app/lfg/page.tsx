import { requireAdminPermission } from "@/lib/auth/session";
import { prisma } from "@/lib/utils/prisma";
import { listInventoryTitleOptions } from "@/lib/ludothek/inventory-titles";
import { PageHeading } from "@/components/ui/page-heading";
import {
  getLfgStatus,
  matchesLfgTimeframeFilter,
  parseLfgSearchParams,
} from "@/lib/content/lfg";
import {
  LfgList,
  type LfgPostSummary,
} from "@/components/feature/lfg/lfg-list";
import { LfgFilterPanel } from "@/components/feature/lfg/lfg-filter-panel";
import { CreateLfgDialog } from "@/components/feature/lfg/create-lfg-dialog";
import { LfgTabs } from "@/components/feature/lfg/lfg-tabs";
import { parseLfgTab } from "@/lib/ludothek/lfg-tab";
import { WantedByOthersTab } from "@/components/feature/lfg/wanted-by-others-tab";
import { listWantedByOthers } from "@/lib/ludothek/wanted-by-others";
import { parseWantedParams } from "@/lib/ludothek/wanted-by-others-params";
import { formatDateMedium } from "@/lib/utils/format";

export default async function LfgPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { meeple } = await requireAdminPermission("lfg:participate");
  const rawSearchParams = await searchParams;
  const tab = parseLfgTab(rawSearchParams.tab);
  const wantedParams = parseWantedParams(rawSearchParams);
  const boardGameOptions = await listInventoryTitleOptions();

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        eyebrow="Schwarzes Brett"
        title="Spielergesuche (LFG)"
        description="Finde Mitspielende – für ein bestimmtes Spiel oder einfach spontan für einen Abend."
        action={
          <CreateLfgDialog
            boardGameOptions={boardGameOptions}
            viewerAddress={meeple.address}
          />
        }
      />
      <LfgTabs tab={tab}>
        {tab === "wunsch" ? (
          <WantedByOthersTab
            params={wantedParams}
            page={await listWantedByOthers(meeple.id, wantedParams)}
            boardGameOptions={boardGameOptions}
            viewerAddress={meeple.address}
          />
        ) : (
          <PostsTab
            rawSearchParams={rawSearchParams}
            meepleId={meeple.id}
            boardGameOptions={boardGameOptions}
          />
        )}
      </LfgTabs>
    </div>
  );
}

async function PostsTab({
  rawSearchParams,
  meepleId,
  boardGameOptions,
}: {
  rawSearchParams: Record<string, string | string[] | undefined>;
  meepleId: string;
  boardGameOptions: Awaited<ReturnType<typeof listInventoryTitleOptions>>;
}) {
  const filters = parseLfgSearchParams(rawSearchParams);
  const posts = await prisma.lfgPost.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      createdBy: { select: { displayName: true } },
      participants: { select: { meepleId: true } },
    },
  });

  const now = new Date();
  const summaries: LfgPostSummary[] = posts
    .filter(
      (post) =>
        !filters.boardGameId || post.boardGameId === filters.boardGameId,
    )
    .filter(
      (post) =>
        !filters.zeitraum ||
        matchesLfgTimeframeFilter(post, filters.zeitraum, now),
    )
    .map((post) => ({
      id: post.id,
      title: post.title,
      gameTitle: post.gameTitle,
      dateLabel: post.plannedAt
        ? formatDateMedium(post.plannedAt)
        : (post.dateNote ?? "Termin offen"),
      location: post.location,
      creatorName: post.createdBy.displayName,
      participantCount: post.participants.length,
      maxParticipants: post.maxParticipants,
      status: getLfgStatus(post, post.participants.length, now),
      isParticipant: post.participants.some((p) => p.meepleId === meepleId),
    }))
    .filter(
      (post) =>
        !filters.status ||
        (filters.status === "frei" && post.status === "offen") ||
        (filters.status === "voll" && post.status === "voll"),
    );

  return (
    <div className="flex flex-col gap-6">
      <LfgFilterPanel
        basePath="/lfg"
        rawSearchParams={rawSearchParams}
        filters={filters}
        gameOptions={boardGameOptions}
      />
      <LfgList posts={summaries} />
    </div>
  );
}
