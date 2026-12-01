"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CoverMedia } from "@/components/ui/cover-media";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils/cn";

/**
 * Große Bildvorschau im Dialog, unbeschnitten. Mit mehreren Bildern gibt es
 * Pfeile und eine Miniaturleiste. `index === null` heißt geschlossen.
 */
export function ImagePreviewDialog({
  images,
  title,
  index,
  onIndexChange,
  showTitle = false,
}: {
  images: string[];
  title: string;
  index: number | null;
  onIndexChange: (index: number | null) => void;
  /** Titel sichtbar über dem Bild statt nur für Screenreader. */
  showTitle?: boolean;
}) {
  const step = (by: number) => {
    if (index === null) return;
    onIndexChange((index + by + images.length) % images.length);
  };
  const several = images.length > 1;

  return (
    <Dialog
      open={index !== null}
      onOpenChange={(open) => !open && onIndexChange(null)}
    >
      <DialogContent className="sm:max-w-3xl">
        <DialogTitle className={cn(!showTitle && "sr-only")}>
          {title}
        </DialogTitle>
        {index !== null && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              {several && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Vorheriges Bild"
                  onClick={() => step(-1)}
                >
                  <ChevronLeft className="size-5" />
                </Button>
              )}
              <CoverMedia
                imageUrl={images[index]}
                alt={title}
                fit="contain"
                sizing="natural"
                className="max-h-[75vh] min-w-0 flex-1"
              />
              {several && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Nächstes Bild"
                  onClick={() => step(1)}
                >
                  <ChevronRight className="size-5" />
                </Button>
              )}
            </div>
            {several && (
              <div className="flex justify-center gap-2 overflow-x-auto">
                {images.map((url, position) => (
                  <button
                    key={url}
                    type="button"
                    aria-label={`Bild ${position + 1} anzeigen`}
                    onClick={() => onIndexChange(position)}
                    className={cn(
                      "size-14 shrink-0 overflow-hidden rounded-md border-2",
                      position === index
                        ? "border-foreground"
                        : "border-transparent",
                    )}
                  >
                    <CoverMedia
                      sizes="96px"
                      imageUrl={url}
                      alt=""
                      aspect="aspect-square"
                      fit="cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
