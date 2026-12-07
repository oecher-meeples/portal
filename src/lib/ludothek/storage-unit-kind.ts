import type { StorageUnitKind } from "@prisma/client";

export const STORAGE_UNIT_KIND_LABELS: Record<StorageUnitKind, string> = {
  BOX: "Box",
  SHELF: "Regal",
  EVENT: "Event-Einheit",
  COMPARTMENT: "Fach",
  DIGITAL: "Digital",
};
