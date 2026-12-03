import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { DndContext } from "@dnd-kit/core";
import { HelperPoolBar, type PoolMeeple } from "./helper-pool-bar";

afterEach(cleanup);

const entry = (helperId: string, name: string): PoolMeeple => ({
  helperId,
  isGuest: true,
  displayName: name,
  roleId: "r1",
  availabilityStartsAt: "2026-12-05T09:00:00.000Z",
  availabilityEndsAt: "2026-12-05T20:00:00.000Z",
});

describe("HelperPoolBar (#832)", () => {
  function setup(capacity: number) {
    return render(
      <DndContext>
        <HelperPoolBar
          dayId="d1"
          columns={[
            { roleId: "r1", roleName: "Küche", capacity, startColumn: 0 },
          ]}
          pool={[entry("h1", "Anna"), entry("h2", "Ben")]}
          activeHelperId={null}
          helperLoad={{
            minutesByHelper: { h1: 0, h2: 300 },
            averageMinutes: 150,
          }}
        />
      </DndContext>,
    );
  }

  it("lays the helpers out in as many columns as the role has places", () => {
    const { container } = setup(3);
    const area = container.querySelector(".border-l-2") as HTMLElement;
    expect(area.style.gridTemplateColumns).toBe("repeat(3, minmax(0px, 1fr))");
  });

  it("sorts the helpers alphabetically, row by row (#833)", () => {
    render(
      <DndContext>
        <HelperPoolBar
          dayId="d1"
          columns={[
            { roleId: "r1", roleName: "Küche", capacity: 2, startColumn: 0 },
          ]}
          pool={[entry("h3", "Zoe"), entry("h1", "Anna"), entry("h2", "Ben")]}
          activeHelperId={null}
          helperLoad={{ minutesByHelper: {}, averageMinutes: 0 }}
        />
      </DndContext>,
    );
    expect(
      screen.getAllByRole("button").map((button) => button.textContent),
    ).toEqual(["Anna", "Ben", "Zoe"]);
  });

  it("has no already-planned ring anymore (#833)", () => {
    const { container } = setup(1);
    expect(container.querySelector(".ring-amber-600")).toBeNull();
  });

  it("shows a utilization dot behind every helper", () => {
    setup(2);
    expect(
      screen.getAllByRole("img", { name: /Gesamtauslastung/ }),
    ).toHaveLength(2);
  });
});

describe("HelperPoolBar — leere Spalte (#968)", () => {
  function renderEmpty(unfilteredPool?: PoolMeeple[]) {
    render(
      <DndContext>
        <HelperPoolBar
          dayId="d1"
          columns={[
            { roleId: "r1", roleName: "Küche", capacity: 1, startColumn: 0 },
          ]}
          pool={[]}
          unfilteredPool={unfilteredPool}
          activeHelperId={null}
          helperLoad={{ minutesByHelper: {}, averageMinutes: 0 }}
        />
      </DndContext>,
    );
  }

  it("says nobody is available when the role has no helpers at all", () => {
    renderEmpty([]);
    expect(screen.getByText("Niemand verfügbar")).toBeInTheDocument();
  });

  it("points to the filter when it hides every helper of the role", () => {
    renderEmpty([entry("h1", "Anna")]);
    expect(
      screen.getByText(
        "Alle verfügbaren Helfer sind durch einen Filter ausgeblendet",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Niemand verfügbar")).not.toBeInTheDocument();
  });
});
