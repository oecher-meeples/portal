"use client";

import { useState } from "react";
import { CoverMedia } from "@/components/ui/cover-media";
import { ImagePreviewDialog } from "@/components/ui/image-preview-dialog";

/** Kleines quadratisches Vorschaubild, Klick vergrößert. Ohne Bild bleibt nur
 * der Platzhalter. */
export function ZoomableThumbnail({
  imageUrl,
  title,
}: {
  imageUrl: string | null;
  title: string;
}) {
  const [preview, setPreview] = useState<number | null>(null);
  const thumbnail = (
    <CoverMedia
      imageUrl={imageUrl}
      alt=""
      aspect="aspect-square"
      fit="contain"
      sizes="56px"
      className="w-14"
    />
  );

  if (!imageUrl) return <span className="w-14 shrink-0">{thumbnail}</span>;

  return (
    <>
      <button
        type="button"
        className="w-14 shrink-0 cursor-zoom-in"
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
