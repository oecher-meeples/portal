import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { TableHead } from "@/components/ui/table";
import { cn } from "@/lib/utils/cn";

/** Spaltenkopf, der per Klick sortiert (#1029) — die Klickfolge bestimmt der
 * Aufrufer. */
export function SortableTableHead({
  label,
  direction,
  onSort,
}: {
  label: string;
  /** `null`, wenn nicht nach dieser Spalte sortiert wird. */
  direction: "asc" | "desc" | null;
  onSort: () => void;
}) {
  const Arrow =
    direction === "asc"
      ? ArrowUp
      : direction === "desc"
        ? ArrowDown
        : ArrowUpDown;

  return (
    <TableHead
      aria-sort={
        direction === "asc"
          ? "ascending"
          : direction === "desc"
            ? "descending"
            : "none"
      }
    >
      <button
        type="button"
        onClick={onSort}
        className="flex cursor-pointer items-center gap-1 rounded py-1"
      >
        {label}
        <Arrow
          aria-hidden
          className={cn(
            "size-3.5",
            direction ? "text-primary" : "text-muted-foreground/60",
          )}
        />
      </button>
    </TableHead>
  );
}
