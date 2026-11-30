"use server";

import { revalidatePath } from "next/cache";
import { requireActionPermission } from "@/lib/auth/action-guards";
import { toStoredBlobRef } from "@/lib/utils/blob-access";
import { deleteBlobs } from "@/lib/utils/blob-delete";
import { normaliseBlobPath } from "@/lib/utils/blob-path";
import { createBlobUploadToken } from "@/lib/utils/blob-upload-token";
import {
  HOME_HERO_BLOB_PREFIX,
  replaceHomeHeroImageKey,
} from "@/lib/content/home-hero";

const MAX_HERO_BYTES = 8 * 1024 * 1024;
const HERO_CONTENT_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** Upload-Token für das Willkommensbild der Startseite (#704) — nur Bilder. */
export async function getHomeHeroUploadToken(
  pathname: string,
  contentType: string,
) {
  await requireActionPermission("admin:access");

  return createBlobUploadToken({
    pathname: normaliseBlobPath(pathname, HOME_HERO_BLOB_PREFIX),
    contentType,
    allowedContentTypes: HERO_CONTENT_TYPES,
    addRandomSuffix: true,
    maximumSizeInBytes: MAX_HERO_BYTES,
  });
}

async function swapHeroImage(key: string | null) {
  const previous = await replaceHomeHeroImageKey(key);
  if (previous && previous !== key) await deleteBlobs([previous]);
  revalidatePath("/");
  return { success: true as const };
}

export async function setHomeHeroImage(fileUrl: string) {
  await requireActionPermission("admin:access");

  return swapHeroImage(toStoredBlobRef(fileUrl, HOME_HERO_BLOB_PREFIX));
}

export async function removeHomeHeroImage() {
  await requireActionPermission("admin:access");

  return swapHeroImage(null);
}
