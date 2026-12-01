import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ReorderSortTable } from "./reorder-sort-table";

afterEach(cleanup);

const COLUMNS = [
  { key: "title", label: "Spielname" },
  { key: "value", label: "Wert", numeric: true },
];
const ROWS = [
  ["Catan", "34,99 €"],
  ["Azul", ""],
];

function renderTable(
  props: Partial<React.ComponentProps<typeof ReorderSortTable>> = {},
) {
  const onSort = vi.fn();
  render(
    <ReorderSortTable
      columns={COLUMNS}
      rows={ROWS}
      sort={[]}
      onSort={onSort}
      onReorder={vi.fn()}
      {...props}
    />,
  );
  return { onSort };
}

describe("ReorderSortTable", () => {
  it("renders headers and cells, with a dash for empty values", () => {
    renderTable();

    expect(
      screen.getByRole("columnheader", { name: /Spielname/ }),
    ).toBeInTheDocument();
    expect(screen.getByText("Catan")).toBeInTheDocument();
    expect(screen.getByText("–")).toBeInTheDocument();
  });

  it("reports a click on a header as a sort request", () => {
    const { onSort } = renderTable();

    fireEvent.click(screen.getByRole("button", { name: "Wert sortieren" }));

    expect(onSort).toHaveBeenCalledWith("value");
  });

  it("marks the sorted column and numbers several sorts by priority", () => {
    renderTable({
      sort: [
        { key: "value", dir: "desc" },
        { key: "title", dir: "asc" },
      ],
    });

    expect(screen.getByRole("columnheader", { name: /Wert/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    expect(
      screen.getByRole("columnheader", { name: /Spielname/ }),
    ).toHaveAttribute("aria-sort", "ascending");
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();
  });

  it("shows no priority number for a single sort", () => {
    renderTable({ sort: [{ key: "title", dir: "asc" }] });

    expect(screen.queryByText("1")).not.toBeInTheDocument();
  });

  it("shows the empty text without rows", () => {
    renderTable({ rows: [], emptyText: "Nichts da." });

    expect(screen.getByText("Nichts da.")).toBeInTheDocument();
  });
});
