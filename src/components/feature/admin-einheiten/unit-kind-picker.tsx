"use client";

import type { StorageUnitKind } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { STORAGE_UNIT_KIND_LABELS } from "@/lib/ludothek/unit-tree";

/** Arten, die man von Hand anlegt — Event-Einheiten entstehen automatisch. */
export type CreatableUnitKind = Exclude<StorageUnitKind, "EVENT">;

const CREATABLE_KINDS: CreatableUnitKind[] = [
  "BOX",
  "SHELF",
  "COMPARTMENT",
  "DIGITAL",
];

/** Umschalter für die Art einer neuen Einheit (Einzel- und Block-Anlage). */
export function UnitKindPicker({
  value,
  onChange,
}: {
  value: CreatableUnitKind;
  onChange: (kind: CreatableUnitKind) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {CREATABLE_KINDS.map((kind) => (
        <Button
          key={kind}
          type="button"
          size="sm"
          variant={value === kind ? "default" : "outline"}
          onClick={() => onChange(kind)}
        >
          {STORAGE_UNIT_KIND_LABELS[kind]}
        </Button>
      ))}
    </div>
  );
}
