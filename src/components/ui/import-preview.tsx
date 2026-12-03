import type { ReactNode } from "react";
import { Table } from "@/components/ui/table";

/** Vorschau eines Zeilen-Imports: Zählzeile, scrollbare Tabelle (`children`
 * = `TableHeader` + `TableBody`) und die Fehler je Zeile. */
export function ImportPreview({
  validCount,
  errors,
  children,
}: {
  validCount: number;
  errors: { line: number; message: string }[];
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-muted-foreground text-sm">
        {validCount} gültige Zeile(n), {errors.length} Fehler
      </p>
      <div className="max-h-48 overflow-auto rounded-md border">
        <Table>{children}</Table>
      </div>
      {errors.length > 0 && (
        <ul className="text-destructive text-sm">
          {errors.map((error) => (
            <li key={error.line}>{error.message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
