import { isGameInEventRoom } from "@/lib/events/guest-area";
import { getOpenEventLoanFor } from "@/lib/events/event-loan-open";
import { findCurrentEvent } from "@/lib/events/upcoming";
import {
  pickEventLoanCopyId,
  type EventLoanButtonState,
} from "@/lib/events/event-loan-button";

/** Sichtbarkeitsregel der Buttons: Recht, laufendes Event, Exemplar im Raum (#725). */
export async function loadEventLoanButtonState({
  copies,
  selectedCopyId,
  canEventGames,
}: {
  copies: { id: string; isPrivate: boolean }[];
  selectedCopyId?: string;
  canEventGames: boolean;
}): Promise<EventLoanButtonState | null> {
  if (!canEventGames) return null;
  const gameCopyId = pickEventLoanCopyId(copies, selectedCopyId);
  if (!gameCopyId) return null;
  const event = await findCurrentEvent();
  if (!event || !(await isGameInEventRoom(gameCopyId, event.id))) return null;
  const open = await getOpenEventLoanFor({ gameCopyId });
  return { eventId: event.id, gameCopyId, open: open !== null };
}
