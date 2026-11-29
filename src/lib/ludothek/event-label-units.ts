import { listEventUnitTree } from "@/lib/ludothek/event-unit-tree";
import type { LabelUnit } from "@/lib/inventory/labels";
import type { DbClient } from "@/lib/utils/prisma";
import { prisma } from "@/lib/utils/prisma";

/**
 * Alle dem Event zugewiesenen Einheiten fürs Etikettenblatt (#758): Event-
 * Einheit plus Baum darunter, egal ob für das Event angelegt oder umgelagert,
 * ohne stillgelegte. Leer ohne (aktive) Event-Einheit.
 */
export async function collectEventLabelUnits(
  eventId: string,
  tx: DbClient = prisma,
): Promise<LabelUnit[]> {
  const tree = await listEventUnitTree(eventId, tx);
  if (!tree || tree.retired) return [];
  return [tree.root, ...tree.attached].map(({ id, code, label, kind }) => ({
    id,
    code,
    label,
    kind,
  }));
}
