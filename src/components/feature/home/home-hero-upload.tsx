"use client";

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FileField } from "@/components/ui/file-field";
import { useAction } from "@/components/ui/use-action";
import { useBlobUpload } from "@/lib/utils/use-blob-upload";
import {
  getHomeHeroUploadToken,
  removeHomeHeroImage,
  setHomeHeroImage,
} from "@/components/feature/home/home-hero-actions";

/** Admin-Steuerung für das Willkommensbild der Startseite (#704): hochladen,
 * ersetzen, entfernen. Wirkt sofort und ist für alle sichtbar. */
export function HomeHeroUpload({ hasImage }: { hasImage: boolean }) {
  const {
    uploadFiles,
    isUploading,
    error: uploadError,
  } = useBlobUpload("site", getHomeHeroUploadToken);
  const { run, pending, error } = useAction();

  async function handleSelected(files: File[]) {
    const file = files[0];
    if (!file) return;

    const [fileUrl] = await uploadFiles([file]);
    if (!fileUrl) return;

    await run(() => setHomeHeroImage(fileUrl));
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <FileField
          id="home-hero-upload"
          label="Willkommensbild"
          hint="JPG, PNG oder WebP bis 8 MB — für alle Besucher sichtbar."
          accept="image/jpeg,image/png,image/webp"
          disabled={isUploading || pending}
          onFilesSelected={handleSelected}
        />
        {hasImage && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isUploading || pending}
            onClick={() => run(() => removeHomeHeroImage())}
          >
            <Trash2 />
            Entfernen
          </Button>
        )}
      </div>
      {(uploadError || error) && (
        <p className="text-destructive text-sm">{uploadError || error}</p>
      )}
    </div>
  );
}
