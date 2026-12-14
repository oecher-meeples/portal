import { LocationLink } from "@/components/ui/location-link";
import Link from "next/link";
import { after } from "next/server";
import { Pencil, Share2 } from "lucide-react";
import { ContentTypeBadge } from "@/components/entities/content-type-badge";
import { SurveyDeadlineBanner } from "@/components/entities/survey-deadline-banner";
import { CoverMedia } from "@/components/ui/cover-media";
import { Button } from "@/components/ui/button";
import { MarkdownContent } from "@/components/ui/markdown-content";
import { PageTitle } from "@/components/ui/page-title";
import { ShareButton } from "@/components/ui/share-button";
import { formatDate } from "@/lib/utils/format";
import { getRequestOrigin } from "@/lib/utils/request-origin";
import type { getContentBySlug } from "@/lib/content/content";
import { verifyLinkedEventOrUnpublish } from "@/lib/content/termin-posts";

type PostDetailViewProps = {
  item: NonNullable<Awaited<ReturnType<typeof getContentBySlug>>>;
  canEdit?: boolean;
};

export async function PostDetailView({ item, canEdit }: PostDetailViewProps) {
  const origin = await getRequestOrigin();
  // Existenz-/Sync-Check für auto-generierte Termin-Beiträge (#463), nach dem
  // Rendern und ohne öffentlich aufrufbare Action (#1161). Ein gelöschter
  // Termin wirkt damit ab dem nächsten Aufruf.
  const postId = item.hasEventSource ? item.id : undefined;
  if (postId) after(() => verifyLinkedEventOrUnpublish(postId));
  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <CoverMedia
        imageUrl={item.coverImageUrl}
        alt={item.title}
        label="TITELBILD"
        sizing="natural"
      />
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ContentTypeBadge type={item.type} />
          {item.instagram && item.instagramPostUrl && (
            <a
              href={item.instagramPostUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-muted-foreground hover:brand-underline inline-flex items-center gap-1 text-xs"
            >
              <Share2 className="size-3.5" />
              Auch auf Instagram
            </a>
          )}
          {item.instagram && !item.instagramPostUrl && (
            <span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
              <Share2 className="size-3.5" />
              Auch auf Instagram
            </span>
          )}
        </div>
        {canEdit && item.id && (
          <Button
            variant="outline"
            size="sm"
            render={
              <Link href={`/admin/news/${item.id}/edit`}>
                <Pencil className="size-3.5" />
                Bearbeiten
              </Link>
            }
          />
        )}
      </div>
      <PageTitle>{item.title}</PageTitle>
      <p className="text-muted-foreground text-sm">
        {formatDate(item.date)}
        {item.author && <> · {item.author}</>}
      </p>
      {item.location && (
        <div className="text-sm">
          <LocationLink location={item.location} />
        </div>
      )}
      {item.type === "umfrage" && (
        <SurveyDeadlineBanner deadline={item.surveyDeadline} />
      )}
      <MarkdownContent body={item.body} />
      <ShareButton url={`${origin}/news/${item.slug}`} title={item.title} />
    </article>
  );
}
