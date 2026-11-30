import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { LudothekFilters } from "@/lib/ludothek/browser";
import {
  LudothekFilterConfigButton,
  useVisibleLudothekFilters,
} from "./ludothek-filter-config";

function Harness({ filters }: { filters: LudothekFilters }) {
  const { visible, selected, setSelected } = useVisibleLudothekFilters(
    filters,
    true,
  );
  return (
    <>
      <LudothekFilterConfigButton
        filters={filters}
        internal
        visible={visible}
        selected={selected}
        setSelected={setSelected}
      />
      <output data-testid="visible">{[...visible].join(",")}</output>
    </>
  );
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("LudothekFilterConfigButton (#578)", () => {
  it("lists one switch per filter and persists a toggle", () => {
    render(<Harness filters={{} as LudothekFilters} />);
    expect(screen.getByTestId("visible")).toHaveTextContent(
      "players,duration,rating,weight,more,zustand",
    );

    fireEvent.click(screen.getByRole("button", { name: "Filter anpassen" }));
    fireEvent.click(screen.getByRole("switch", { name: "Verlag" }));

    expect(screen.getByTestId("visible")).toHaveTextContent("publisher");
    expect(localStorage.getItem("ludothek-visible-filters")).toContain(
      "publisher",
    );
  });

  it("keeps URL-active filters on and locked", () => {
    render(<Harness filters={{ publisher: "Feuerland" } as LudothekFilters} />);
    fireEvent.click(screen.getByRole("button", { name: "Filter anpassen" }));

    const verlag = screen.getByRole("switch", { name: /Verlag/ });
    expect(verlag).toBeChecked();
    expect(verlag).toHaveAttribute("aria-disabled", "true");
  });
});
