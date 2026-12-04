"use client";

import {
  ExportColumnsPanel,
  type ExportColumnSection,
} from "@/components/feature/admin-bestand/export-columns-panel";
import {
  DEFAULT_EXPORT_COLUMNS,
  EXPORT_COLUMN_GROUP_LABELS,
  EXPORT_COLUMN_GROUP_NOTES,
  EXPORT_COLUMNS,
  type BestandExportConfig,
  type ExportColumnGroup,
  type ExportColumnKey,
} from "@/lib/ludothek/bestand-export-config";

const SECTIONS: ExportColumnSection<ExportColumnKey>[] = (
  Object.keys(EXPORT_COLUMN_GROUP_LABELS) as ExportColumnGroup[]
).map((group) => ({
  id: group,
  label: EXPORT_COLUMN_GROUP_LABELS[group],
  note: EXPORT_COLUMN_GROUP_NOTES[group],
  columns: EXPORT_COLUMNS.filter((column) => column.group === group),
}));

/** Spaltenwahl des erweiterten Bestands-Exports (#905), gruppiert. */
export function BestandExportColumnsPanel({
  config,
  onChange,
}: {
  config: BestandExportConfig;
  onChange: (config: BestandExportConfig) => void;
}) {
  return (
    <ExportColumnsPanel
      config={config}
      sections={SECTIONS}
      defaultColumns={DEFAULT_EXPORT_COLUMNS}
      onChange={onChange}
    />
  );
}
