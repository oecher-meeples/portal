import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render as rtlRender,
  screen,
} from "@testing-library/react";
import { DndContext } from "@dnd-kit/core";
import type { ReactElement } from "react";
import {
  HelperListRoles,
  resolveListDrop,
  type ListDragData,
} from "./helper-list-roles";
import type { PoolMeeple } from "./helper-pool-bar";
import type { PlanBooking } from "@/lib/events/shift-plan-types";

afterEach(cleanup);

/** `HelperListRoles` beobachtet Drag-Events und braucht einen `DndContext`. */
const render = (ui: ReactElement) => rtlRender(<DndContext>{ui}</DndContext>);

const role = { roleId: "r1", roleName: "Erklärer", shiftId: "s1" };

const entry = (helperId: string, displayName: string): PoolMeeple => ({
  helperId,
  isGuest: false,
  displayName,
  roleId: "r1",
  availabilityStartsAt: "2026-12-05T10:00:00.000Z",
  availabilityEndsAt: "2026-12-05T22:00:00.000Z",
});

const booking = (helperId: string, displayName: string): PlanBooking =>
  ({
    id: `b-${helperId}`,
    shiftId: "s1",
    roleId: "r1",
    dayId: "d1",
    helperId,
    isGuest: false,
    isFiller: true,
    displayName,
  }) as PlanBooking;

describe("HelperListRoles", () => {
  it("shows the count, assigned helpers with − and available ones with +", () => {
    const onAssign = vi.fn();
    const onUnassign = vi.fn();
    render(
      <HelperListRoles
        roles={[role]}
        pool={[entry("m1", "Anna"), entry("m2", "Ben")]}
        bookings={[booking("m1", "Anna")]}
        onAssign={onAssign}
        onUnassign={onUnassign}
        onAssignAll={vi.fn()}
        onUnassignAll={vi.fn()}
      />,
    );

    expect(screen.getByText("Erklärer")).toBeInTheDocument();
    expect(screen.getByLabelText("1 zugewiesen")).toHaveTextContent("1");
    // Anna ist zugewiesen und daher nicht mehr verfügbar
    expect(screen.queryByRole("button", { name: "Anna zuweisen" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Anna entfernen" }));
    expect(onUnassign).toHaveBeenCalledWith(booking("m1", "Anna"));

    fireEvent.click(screen.getByRole("button", { name: "Ben zuweisen" }));
    expect(onAssign).toHaveBeenCalledWith(role, entry("m2", "Ben"));
  });

  it("renders nothing without list roles", () => {
    render(
      <HelperListRoles
        roles={[]}
        pool={[]}
        bookings={[]}
        onAssign={vi.fn()}
        onUnassign={vi.fn()}
        onAssignAll={vi.fn()}
        onUnassignAll={vi.fn()}
      />,
    );
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("moves everyone at once with the double-arrow buttons (#820)", () => {
    const onAssignAll = vi.fn();
    const onUnassignAll = vi.fn();
    render(
      <HelperListRoles
        roles={[role]}
        pool={[entry("m1", "Anna"), entry("m2", "Ben"), entry("m3", "Cem")]}
        bookings={[booking("m1", "Anna")]}
        onAssign={vi.fn()}
        onUnassign={vi.fn()}
        onAssignAll={onAssignAll}
        onUnassignAll={onUnassignAll}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Erklärer: alle entfernen" }),
    );
    expect(onUnassignAll).toHaveBeenCalledWith([booking("m1", "Anna")]);

    fireEvent.click(
      screen.getByRole("button", { name: "Erklärer: alle zuweisen" }),
    );
    expect(onAssignAll).toHaveBeenCalledWith(role, [
      entry("m2", "Ben"),
      entry("m3", "Cem"),
    ]);
  });

  it("disables a double-arrow button when its list is empty (#820)", () => {
    render(
      <HelperListRoles
        roles={[role]}
        pool={[]}
        bookings={[]}
        onAssign={vi.fn()}
        onUnassign={vi.fn()}
        onAssignAll={vi.fn()}
        onUnassignAll={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Erklärer: alle entfernen" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Erklärer: alle zuweisen" }),
    ).toBeDisabled();
  });
});

describe("Doppelklick/Doppeltipp und Drag & Drop (#923)", () => {
  function setup() {
    const onAssign = vi.fn();
    const onUnassign = vi.fn();
    render(
      <HelperListRoles
        roles={[role]}
        pool={[entry("m1", "Anna"), entry("m2", "Ben")]}
        bookings={[booking("m1", "Anna")]}
        onAssign={onAssign}
        onUnassign={onUnassign}
        onAssignAll={vi.fn()}
        onUnassignAll={vi.fn()}
      />,
    );
    return { onAssign, onUnassign };
  }

  it("toggles the side on double click in both directions", () => {
    const { onAssign, onUnassign } = setup();

    fireEvent.doubleClick(screen.getByText("Anna"));
    expect(onUnassign).toHaveBeenCalledTimes(1);
    fireEvent.doubleClick(screen.getByText("Ben"));
    expect(onAssign).toHaveBeenCalledTimes(1);
  });

  it("toggles the side on a double tap (touch)", () => {
    const { onUnassign } = setup();
    const chip = screen.getByText("Anna");

    fireEvent.pointerUp(chip, { pointerType: "touch" });
    expect(onUnassign).not.toHaveBeenCalled();
    fireEvent.pointerUp(chip, { pointerType: "touch" });
    expect(onUnassign).toHaveBeenCalledTimes(1);
  });

  it("does not toggle twice when the button inside the chip is clicked", () => {
    const { onUnassign } = setup();
    const button = screen.getByRole("button", { name: "Anna entfernen" });

    fireEvent.pointerUp(button, { pointerType: "touch" });
    fireEvent.pointerUp(button, { pointerType: "touch" });
    fireEvent.doubleClick(button);
    expect(onUnassign).not.toHaveBeenCalled();

    fireEvent.click(button);
    expect(onUnassign).toHaveBeenCalledTimes(1);
  });
});

describe("resolveListDrop (#923)", () => {
  const pool = [entry("m2", "Ben")];
  const bookings = [booking("m1", "Anna")];
  const context = { roles: [role], pool, bookings };
  const drag = (
    helperId: string,
    side: ListDragData["side"],
  ): ListDragData => ({
    type: "list",
    helperId,
    isGuest: false,
    displayName: helperId,
    roleId: "r1",
    side,
  });

  it("assigns when an available chip lands on the assigned side", () => {
    expect(
      resolveListDrop(
        drag("m2", "available"),
        {
          type: "list-side",
          roleId: "r1",
          side: "assigned",
        },
        context,
      ),
    ).toEqual({ kind: "assign", role, entry: pool[0] });
  });

  it("unassigns when an assigned chip lands on the available side", () => {
    expect(
      resolveListDrop(
        drag("m1", "assigned"),
        {
          type: "list-side",
          roleId: "r1",
          side: "available",
        },
        context,
      ),
    ).toEqual({ kind: "unassign", booking: bookings[0] });
  });

  it("does nothing on the same side, another role or outside", () => {
    const same = {
      type: "list-side",
      roleId: "r1",
      side: "available",
    } as const;
    expect(resolveListDrop(drag("m2", "available"), same, context)).toBeNull();
    expect(
      resolveListDrop(
        drag("m2", "available"),
        { type: "list-side", roleId: "r2", side: "assigned" },
        context,
      ),
    ).toBeNull();
    expect(
      resolveListDrop(drag("m2", "available"), undefined, context),
    ).toBeNull();
  });
});
