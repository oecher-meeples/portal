import { describe, expect, it } from "vitest";
import {
  nextAdminBestandSort,
  sortAdminBestandRows,
  type AdminBestandSortKey,
} from "./admin-bestand-sort";

function row(
  title: string,
  overrides: Partial<Parameters<typeof sortAdminBestandRows>[0][number]> = {},
) {
  return {
    title,
    inventoryNumber: null,
    valueCents: null,
    responsibleName: null,
    unitChain: "",
    zustand: "frei" as const,
    lastCheckedAtMs: null,
    ...overrides,
  };
}

const rows = [
  row("Azul", {
    inventoryNumber: 10,
    valueCents: 500,
    unitChain: "Regal B",
    zustand: "wartung",
    lastCheckedAtMs: 2000,
  }),
  row("Brügge"),
  row("Catan", {
    inventoryNumber: 9,
    valueCents: 3000,
    responsibleName: "Alex",
    zustand: "ausgeliehen-verfuegbar",
    lastCheckedAtMs: 1000,
  }),
];

function titles(key: AdminBestandSortKey, dir: "asc" | "desc") {
  return sortAdminBestandRows(rows, { key, dir }).map((r) => r.title);
}

describe("sortAdminBestandRows", () => {
  it("keeps the incoming order without a sort", () => {
    expect(sortAdminBestandRows(rows, null)).toBe(rows);
  });

  it("sorts by title in both directions", () => {
    expect(titles("title", "desc")).toEqual(["Catan", "Brügge", "Azul"]);
  });

  it.each([
    ["inventoryNumber", ["Catan", "Azul", "Brügge"]],
    ["value", ["Azul", "Catan", "Brügge"]],
    ["location", ["Catan", "Azul", "Brügge"]],
    ["lastChecked", ["Catan", "Azul", "Brügge"]],
    ["zustand", ["Catan", "Brügge", "Azul"]],
  ] as const)("sorts ascending by %s", (key, expected) => {
    expect(titles(key, "asc")).toEqual(expected);
  });

  it("keeps rows without a value at the end when descending", () => {
    expect(titles("inventoryNumber", "desc")).toEqual([
      "Azul",
      "Catan",
      "Brügge",
    ]);
  });

  it("keeps the incoming order among rows without a value", () => {
    const empty = [row("A"), row("B", { valueCents: 1 }), row("C")];
    expect(
      sortAdminBestandRows(empty, { key: "value", dir: "desc" }).map(
        (r) => r.title,
      ),
    ).toEqual(["B", "A", "C"]);
  });
});

describe("nextAdminBestandSort", () => {
  it("cycles ascending → descending → off", () => {
    const asc = nextAdminBestandSort(null, "value");
    const desc = nextAdminBestandSort(asc, "value");

    expect(asc).toEqual({ key: "value", dir: "asc" });
    expect(desc).toEqual({ key: "value", dir: "desc" });
    expect(nextAdminBestandSort(desc, "value")).toBeNull();
  });

  it("starts ascending when switching columns", () => {
    expect(
      nextAdminBestandSort({ key: "value", dir: "desc" }, "title"),
    ).toEqual({ key: "title", dir: "asc" });
  });
});
