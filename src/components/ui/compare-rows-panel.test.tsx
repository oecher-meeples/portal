import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  CompareRowsPanel,
  NO_VALUE,
  type CompareRow,
} from "./compare-rows-panel";

afterEach(cleanup);

function rows(overrides: Partial<CompareRow>[] = [{}]): CompareRow[] {
  return overrides.map((row, index) => ({
    key: `row-${index}`,
    label: `Feld ${index}`,
    leftValue: "alt",
    rightValue: "neu",
    onPickRight: vi.fn(),
    ...row,
  }));
}

function renderPanel(items: CompareRow[], extra = {}) {
  return render(
    <CompareRowsPanel
      heading="Abweichungen"
      rows={items}
      leftActionLabel="links"
      rightActionLabel="rechts"
      emptyText="Nichts offen."
      {...extra}
    />,
  );
}

describe("CompareRowsPanel", () => {
  it("picks a side and hides the row", () => {
    const onPickLeft = vi.fn();
    const onRowResolved = vi.fn();
    renderPanel(rows([{ onPickLeft }]), { onRowResolved });

    fireEvent.click(screen.getByRole("button", { name: "Feld 0: links" }));

    expect(onPickLeft).toHaveBeenCalled();
    expect(onRowResolved).toHaveBeenCalledWith("row-0");
    expect(screen.getByText("Nichts offen.")).toBeInTheDocument();
  });

  it("fills only rows that are empty on the left", () => {
    const items = rows([{ leftValue: NO_VALUE }, {}]);
    renderPanel(items, { fillEmptyLabel: "Leere füllen" });

    fireEvent.click(screen.getByRole("button", { name: "Leere füllen" }));

    expect(items[0]!.onPickRight).toHaveBeenCalled();
    expect(items[1]!.onPickRight).not.toHaveBeenCalled();
    expect(screen.getByText("Feld 1")).toBeInTheDocument();
  });

  it("offers alternatives and a done button", () => {
    const onPick = vi.fn();
    const onDone = vi.fn();
    renderPanel(rows([{ alternatives: [{ label: "beides", onPick }] }]), {
      onDone,
    });

    fireEvent.click(screen.getByRole("button", { name: "beides" }));
    fireEvent.click(screen.getByRole("button", { name: "Fertig" }));

    expect(onPick).toHaveBeenCalled();
    expect(onDone).toHaveBeenCalled();
  });
});
