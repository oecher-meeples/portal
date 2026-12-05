import { normaliseDisplayLanguage } from "@/lib/ludothek/edition-language";
import type { DbClient } from "@/lib/utils/prisma";

/**
 * Was beim Bearbeiten eines Exemplars als „Angezeigte Sprache“ (#1063)
 * gespeichert wird. Eine Wahl, die nicht zur (neuen) Edition passt, wird
 * verworfen. `undefined`: nichts zu ändern.
 */
export async function nextDisplayLanguage(
  tx: DbClient,
  {
    requested,
    nextVersionId,
    previous,
  }: {
    requested: string | null | undefined;
    /** `undefined`: die Edition bleibt. */
    nextVersionId: string | null | undefined;
    previous: { versionId: string | null; displayLanguage: string | null };
  },
): Promise<string | null | undefined> {
  if (requested === undefined && nextVersionId === undefined) return undefined;

  const choice = requested === undefined ? previous.displayLanguage : requested;
  const versionId =
    nextVersionId === undefined ? previous.versionId : nextVersionId;
  if (!choice || !versionId) return null;

  const version = await tx.boardGameVersion.findUnique({
    where: { id: versionId },
    select: { languages: true },
  });
  return normaliseDisplayLanguage(choice, version?.languages ?? []);
}
