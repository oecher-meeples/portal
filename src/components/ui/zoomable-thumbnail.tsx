"use client";

import { useState } from "react";
import { CoverMedia } from "@/components/ui/cover-media";
import { ImagePreviewDialog } from "@/components/ui/image-preview-dialog";
import { cn } from "@/lib/utils/cn";

/** Quadratisches Vorschaubild (ohne `className` klein), Klick vergrößert. Ohne
 * Bild bleibt nur der Platzhalter. */
export function ZoomableThumbnail({
  imageUrl,
  title,
  className = "w-14",
  sizes = "56px",
}: {
  imageUrl: string | null;
  title: string;
  className?: string;
  sizes?: string;
}) {
  const [preview, setPreview] = useState<number | null>(null);
  const thumbnail = (
    <CoverMedia
      imageUrl={imageUrl}
      alt=""
      aspect="aspect-square"
      fit="contain"
      sizes={sizes}
      className="w-full"
    />
  );

  if (!imageUrl)
    return <span className={cn("shrink-0", className)}>{thumbnail}</span>;

  return (
    <>
      <button
        type="button"
        className={cn("shrink-0 cursor-zoom-in", className)}
        aria-label={`Bild von ${title} vergrößern`}
        onClick={() => setPreview(0)}
      >
        {thumbnail}
      </button>
      <ImagePreviewDialog
        images={[imageUrl]}
        title={title}
        index={preview}
        onIndexChange={setPreview}
        showTitle
      />
    </>
  );
}
