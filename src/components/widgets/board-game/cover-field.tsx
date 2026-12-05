"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { FileField } from "@/components/ui/file-field";
import { ImageCropDialog } from "@/components/ui/image-crop-dialog";
import {
  discardBoardGameCover,
  getBoardGameCoverUploadToken,
} from "@/lib/ludothek/board-game-cover-upload";
import { BOARD_GAME_COVER_PREFIX } from "@/lib/ludothek/board-game-cover-source";
import { compressImage } from "@/lib/utils/compress-image";
import { useBlobUpload } from "@/lib/utils/use-blob-upload";

/**
 * Das eine Cover eines Titels: als Bild-URL oder als eigene Datei (#1070).
 * Beides landet im selben Formularwert; gespeichert (und das alte Objekt
 * gelöscht) wird erst mit dem Titel.
 */
export function CoverField({
  idPrefix,
  value,
  onChange,
  className,
}: {
  idPrefix: string;
  value: string;
  onChange: (url: string) => void;
  className?: string;
}) {
  const [cropFile, setCropFile] = useState<File | null>(null);
  /** In diesem Formular hochgeladen und deshalb noch nirgends gespeichert. */
  const [uploaded, setUploaded] = useState<string[]>([]);
  const { uploadFiles, isUploading, error } = useBlobUpload(
    BOARD_GAME_COVER_PREFIX,
    getBoardGameCoverUploadToken,
  );

  async function replaceCover(next: string) {
    const previous = value;
    onChange(next);
    if (uploaded.includes(previous)) await discardBoardGameCover(previous);
  }

  async function handleCropped(file: File) {
    setCropFile(null);
    const [url] = await uploadFiles([await compressImage(file)]);
    if (!url) return;
    setUploaded((current) => [...current, url]);
    await replaceCover(url);
  }

  return (
    <div className="flex flex-col gap-2">
      <TextField
        id={`${idPrefix}-image-url`}
        label="Bild-URL"
        className={className}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="https://…"
      />
      <div className="flex items-center gap-3">
        {value && (
          // eslint-disable-next-line @next/next/no-img-element -- Vorschau beliebiger, noch ungespeicherter Bild-URLs
          <img
            src={value}
            alt="Aktuelles Cover"
            className="size-16 shrink-0 rounded-md border object-contain"
          />
        )}
        <FileField
          id={`${idPrefix}-image-file`}
          label={value ? "Eigenes Bild (ersetzt das Cover)" : "Eigenes Bild"}
          accept="image/jpeg,image/png,image/webp"
          disabled={isUploading}
          onFilesSelected={(files) => setCropFile(files[0] ?? null)}
        />
        {value && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isUploading}
            onClick={() => replaceCover("")}
          >
            Bild entfernen
          </Button>
        )}
      </div>
      {isUploading && (
        <p className="text-muted-foreground text-sm">Bild wird hochgeladen …</p>
      )}
      {error && <p className="text-destructive text-sm">{error}</p>}
      <ImageCropDialog
        open={cropFile !== null}
        onOpenChange={(open) => !open && setCropFile(null)}
        file={cropFile}
        onCropped={handleCropped}
        title="Cover zuschneiden"
      />
    </div>
  );
}
