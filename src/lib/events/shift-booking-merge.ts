/** Zusammenlegen aufeinanderfolgender Blöcke derselben Person auf derselben
 * Schicht (#972) — reine Entscheidung ohne Datenbank. */

export type MergeBlock = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  confirmedAt: Date | null;
};

export type BookingMergePlan = {
  /** Block, der bestehen bleibt (der früheste beteiligte); `null`: neu anlegen. */
  survivorId: string | null;
  startsAt: Date;
  endsAt: Date;
  /** Nur bestätigt, wenn alle beteiligten Blöcke es waren (Gäste immer). */
  confirmedAt: Date | null;
  /** Blöcke, die in den Survivor aufgehen und gelöscht werden. */
  deleteIds: string[];
};

/**
 * Plant das Zusammenlegen des neu platzierten Blocks `placed` mit direkt
 * davor/danach liegenden Blöcken (`neighbors`: dieselbe Person, dieselbe
 * Schicht, ohne `placed` selbst). `placed.id` ist `null` bei einer neuen
 * Buchung. `placed.confirmed` sagt, ob die Platzierung als bestätigt gilt
 * (neu oder zeitlich verändert: nein, außer bei Gästen).
 *
 * Gibt `null` zurück, wenn kein Nachbar anschließt (nichts zusammenzulegen).
 */
export function planBookingMerge(
  placed: {
    id: string | null;
    startsAt: Date;
    endsAt: Date;
    confirmed: boolean;
  },
  neighbors: MergeBlock[],
  now: Date = new Date(),
): BookingMergePlan | null {
  const before = neighbors.find(
    (block) => block.endsAt.getTime() === placed.startsAt.getTime(),
  );
  const after = neighbors.find(
    (block) => block.startsAt.getTime() === placed.endsAt.getTime(),
  );
  if (!before && !after) return null;

  const involved = [before, after].filter((block) => block !== undefined);
  const confirmed =
    placed.confirmed && involved.every((block) => block.confirmedAt !== null);
  const survivorId = before?.id ?? placed.id;
  const deleteIds = [placed.id, after?.id].filter(
    (id): id is string => id !== null && id !== undefined && id !== survivorId,
  );
  return {
    survivorId,
    startsAt: before?.startsAt ?? placed.startsAt,
    endsAt: after?.endsAt ?? placed.endsAt,
    confirmedAt: confirmed
      ? (involved.find((block) => block.confirmedAt)?.confirmedAt ?? now)
      : null,
    deleteIds,
  };
}
