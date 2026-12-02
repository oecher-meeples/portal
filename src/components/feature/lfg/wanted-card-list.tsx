"use client";

import { Children, useCallback, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useInfiniteScroll } from "@/components/ui/use-infinite-scroll";

/** Karten des LFG-Tabs „Das möchten andere spielen“ (#960): umbrechende
 * Flex-Zeile, jede Karte 310–500 px breit (mobil volle Breite). Erreicht das
 * Ende der Liste den Sichtbereich, lädt `nextHref` (`?seiten=n+1`) die nächste
 * Seite nach — mit Ladeindikator, am Ende der Hinweis „Alle Spiele geladen“. */
export function WantedCardList({
  children,
  hasMore,
  nextHref,
}: {
  children: ReactNode;
  hasMore: boolean;
  nextHref: string;
}) {
  const router = useRouter();
  const [isLoading, startTransition] = useTransition();
  const items = Children.toArray(children);
  const loadMore = useCallback(
    (href: string) =>
      startTransition(() => router.replace(href, { scroll: false })),
    [router],
  );
  const { sentinelRef, isEndReached } = useInfiniteScroll(items, {
    initialCount: items.length,
    step: 0,
    onLoadMore: loadMore,
    cursor: nextHref,
    hasMore,
  });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start gap-3">
        {items.map((child, index) => (
          <div
            key={index}
            className="max-w-[500px] min-w-0 shrink grow basis-[min(100%,310px)]"
          >
            {child}
          </div>
        ))}
      </div>
      {isLoading && (
        <p
          className="text-muted-foreground flex items-center justify-center gap-2 py-2 text-sm"
          role="status"
        >
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Lädt weitere Spiele …
        </p>
      )}
      {isEndReached && !isLoading && (
        <p className="text-muted-foreground py-2 text-center text-sm">
          Alle Spiele geladen.
        </p>
      )}
      <div ref={sentinelRef} />
    </div>
  );
}
