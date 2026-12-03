import { HoldingOrigin } from "@prisma/client";
import { prisma } from "@/lib/utils/prisma";
import { HoldingConflictError } from "@/lib/ludothek/errors";
import { closeAndOpen, requireOpenHolding } from "@/lib/ludothek/holdings";
import { EXTERNAL_NOTE_PREFIX } from "@/lib/ludothek/holder-name";
import { meepleManagesGames } from "@/lib/ludothek/holding-settlement";

/**
 * "An extern weitergegeben" (#333b): self-service, jedes Meeple kann sein
 * eigenes Exemplar an eine Freitext-benannte externe Person weitergeben, ohne
 * dass diese im Portal existiert.
 *
 * Modellierungsentscheidung (bewusste Abweichung von der im Plan skizzierten
 * Alternative, ein Freitextfeld direkt auf `GameHolding` zu erlauben): der
 * Aufenthalt zeigt auf das dauerhafte Sammelkonto "Anonymer Meeple" (ein
 * echtes `Member`, siehe `prisma/seed.ts::ensureAnonymerMeeple`), der Name der
 * externen Person landet im ohnehin vorhandenen `note`-Feld. Das hält
 * `vereinsmitgliedId` als reine FK-Spalte (keine Freitext-Sonderfall-
 * Verzweigung an jeder Stelle, die sie liest — Ludothek-Browser, Admin-Bestand,
 * Bank-Export …) und macht "wie viele Spiele sind gerade extern" direkt
 * auswertbar (Filter auf das Sammelkonto statt auf ein zweites, nullable
 * Freitextfeld). Kein Ablehnen-Pfad: die empfangende Seite (das Sammelkonto)
 * wird nie gefragt, daher ist der neue Aufenthalt immer sofort bestätigt.
 */
export async function handOverToExternal({
  gameCopyId,
  externalName,
  anonymerMeepleVereinsmitgliedId,
  recordedByMeepleId,
}: {
  gameCopyId: string;
  externalName: string;
  anonymerMeepleVereinsmitgliedId: string;
  recordedByMeepleId: string;
}) {
  const trimmedName = externalName.trim();
  if (!trimmedName) {
    throw new HoldingConflictError("Bitte einen Namen angeben.");
  }

  return prisma.$transaction(async (tx) => {
    const previous = await requireOpenHolding(tx, gameCopyId);
    if (!previous.vereinsmitgliedId) {
      throw new HoldingConflictError(
        "Weitergeben kann nur, wer das Spiel gerade selbst bei sich hat — es liegt aktuell in einer Einheit.",
      );
    }
    // Self-Service gilt nur für das eigene Exemplar; fremde nur der Spielewart.
    const holder = await tx.member.findUnique({
      where: { id: previous.vereinsmitgliedId },
      select: { meepleId: true },
    });
    if (
      holder?.meepleId !== recordedByMeepleId &&
      !(await meepleManagesGames(tx, recordedByMeepleId))
    ) {
      throw new HoldingConflictError(
        "An extern weitergeben kann nur, wer das Spiel gerade selbst bei sich hat.",
      );
    }

    return closeAndOpen(tx, {
      gameCopyId,
      previous,
      target: { vereinsmitgliedId: anonymerMeepleVereinsmitgliedId },
      origin: HoldingOrigin.HANDOVER,
      recordedByMeepleId,
      confirmedAt: new Date(),
      note: `${EXTERNAL_NOTE_PREFIX}${trimmedName}`,
    });
  });
}
