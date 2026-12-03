import { EYEBROW_CLASS, ICON_BADGE_CLASS } from "@/components/ui/icon-badge";
import { cn } from "@/lib/utils/cn";
import { Card, CardAction, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";
import Image from "next/image";
import { Calendar, HeartHandshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CoverMedia } from "@/components/ui/cover-media";
import { HomeHeroUpload } from "@/components/feature/home/home-hero-upload";
import { ContentCard } from "@/components/entities/content-card";
import { LocationLink } from "@/components/ui/location-link";
import { formatDate } from "@/lib/utils/format";
import type { getLatestPosts } from "@/lib/content/content";
import type { getUpcomingEventsWithCalendar } from "@/lib/content/calendar";
import { PageContainer } from "@/components/ui/page-container";
import { PageTitle } from "@/components/ui/page-title";

type HomeViewProps = {
  events: Awaited<ReturnType<typeof getUpcomingEventsWithCalendar>>;
  posts: Awaited<ReturnType<typeof getLatestPosts>>;
  gameCount: number;
  /** Willkommensbild (#704); `null` = Vereinslogo als Platzhalter. */
  heroImageUrl: string | null;
  /** Admins sehen die Upload-Steuerung unter dem Bild. */
  canEditHero: boolean;
};

export function HomeView({
  events,
  posts,
  gameCount,
  heroImageUrl,
  canEditHero,
}: HomeViewProps) {
  return (
    <PageContainer className="gap-10">
      <section className="flex flex-col gap-2">
        <p className={EYEBROW_CLASS}>Willkommen bei den Oecher Meeples</p>
        <PageTitle>Der Brettspielverein für Aachen und Umgebung</PageTitle>
        <p className="text-muted-foreground max-w-2xl">
          Spielen, leihen, treffen. Von Kennerspiel bis Familienabend – bei uns
          findest du Runde, Regelerklärung und über {gameCount} Spiele in der
          Vereins-Ludothek.
        </p>
      </section>

      <section className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card className="gap-4">
          {heroImageUrl ? (
            <CoverMedia
              imageUrl={heroImageUrl}
              alt="Spieleabend der Oecher Meeples"
              aspect="aspect-[16/9]"
              sizes="(min-width: 1024px) 60vw, 100vw"
              className="rounded-md border"
            />
          ) : (
            <div className="bg-muted relative flex aspect-[16/9] items-end justify-center overflow-hidden rounded-md border">
              <Image
                src="/icons/Logo-Oecher-Meeples.png"
                alt="Vereinslogo"
                width={3840}
                height={1000}
                className="h-auto w-full object-contain dark:hidden"
              />
              <Image
                src="/icons/oecher-meeples-header-dark.png"
                alt="Vereinslogo"
                width={3840}
                height={1000}
                className="hidden h-auto w-full object-contain dark:block"
              />
            </div>
          )}
          {canEditHero && <HomeHeroUpload hasImage={heroImageUrl !== null} />}
          <div className="flex flex-wrap gap-3">
            <Button render={<Link href="/downloads">Mitglied werden</Link>} />
            <Button
              variant="outline"
              render={<Link href="/news">Nächster Spieleabend →</Link>}
            />
          </div>
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="flex-1">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className={cn(ICON_BADGE_CLASS, "size-4")} />
                Nächste Termine
              </CardTitle>
              <CardAction>
                <Link href="/news" className="link-brand text-sm">
                  Kalender
                </Link>
              </CardAction>
            </CardHeader>
            <ul className="flex flex-col divide-y">
              {events.map((event) => (
                <li
                  key={event.slug}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="font-medium">{event.title}</p>
                    <p className="text-muted-foreground text-sm">
                      {event.location ? (
                        <LocationLink location={event.location} />
                      ) : (
                        "Details folgen"
                      )}
                    </p>
                  </div>
                  <span className="bg-muted shrink-0 rounded px-2 py-1 font-mono text-xs">
                    {formatDate(event.date)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>

          {/* #420: Sperre aus #96 aufgehoben — der PayPal-Link war damals
           * nur ein Mock, ist seit #267 aber real, deshalb auch für Gäste. */}
          <Card className="bg-primary/10 block">
            <h2 className="flex items-center gap-2 font-serif text-lg font-bold">
              <HeartHandshake className="size-4" />
              Unterstütze uns
            </h2>
            <p className="text-muted-foreground mt-1.5 text-sm">
              Deine Spende hält die Ludothek am Leben – neue Spiele, Etiketten,
              Eventmaterial.
            </p>
            <Button
              className="mt-3"
              render={<Link href="/spenden">Jetzt spenden (PayPal)</Link>}
            />
          </Card>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold">Aus dem Newsroom</h2>
          <Link href="/news" className="link-brand text-sm">
            Alle Beiträge →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <ContentCard key={post.slug} item={post} />
          ))}
        </div>
      </section>
    </PageContainer>
  );
}
