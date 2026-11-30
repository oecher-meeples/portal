import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { AssignedBlock, SHIFT_ROW_HEIGHT_PX } from "./assigned-block";
import type { PlanBooking } from "@/lib/events/shift-plan-types";

afterEach(cleanup);

const booking = (extra: Partial<PlanBooking> = {}): PlanBooking => ({
  id: "b1",
  shiftId: "s1",
  roleId: "r1",
  dayId: "d1",
  helperId: "h1",
  isGuest: false,
  isFiller: false,
  displayName: "Anna",
  profilePictureUrl: null,
  startsAt: "2026-12-05T09:00:00.000Z",
  endsAt: "2026-12-05T11:00:00.000Z",
  confirmedAt: "2026-12-05T08:00:00.000Z",
  slotIndex: null,
  availabilityStartsAt: "2026-12-05T08:00:00.000Z",
  availabilityEndsAt: "2026-12-05T20:00:00.000Z",
  ...extra,
});

function renderBlock(b: PlanBooking, rowHeightPx = SHIFT_ROW_HEIGHT_PX) {
  const boundaries = [
    new Date("2026-12-05T09:00:00.000Z"),
    new Date("2026-12-05T11:00:00.000Z"),
  ];
  return render(
    <AssignedBlock
      booking={b}
      gridColumn={2}
      columnStart={2}
      columnCount={1}
      rowStart={2}
      rowEnd={3}
      maxRow={3}
      rowHeightPx={rowHeightPx}
      boundaries={boundaries}
      onUnassign={vi.fn()}
      onResize={vi.fn()}
      onMove={vi.fn()}
    />,
  );
}

describe("AssignedBlock — Profilbild (#824)", () => {
  it("doubles the row height", () => {
    expect(SHIFT_ROW_HEIGHT_PX).toBe(112);
  });

  it("shows the profile picture centered above the name", () => {
    renderBlock(booking({ profilePictureUrl: "https://example.test/a.png" }));
    expect(screen.getByText("Anna")).toBeInTheDocument();
    expect(screen.getByText("Anna").parentElement).toHaveClass(
      "items-center",
      "justify-center",
    );
  });

  it("centers the name even without a picture (#830)", () => {
    renderBlock(booking());
    expect(screen.getByText("Anna").parentElement).toHaveClass(
      "items-center",
      "justify-center",
      "text-center",
    );
  });

  it("shows only the name without a picture (guests, hidden pictures)", () => {
    const { container } = renderBlock(booking());
    expect(screen.getByRole("button", { name: /Anna/ })).toHaveTextContent(
      "Anna",
    );
    expect(container.querySelector("[data-slot='avatar']")).toBeNull();
  });
});

describe("AssignedBlock — Skalierung (#834)", () => {
  it("scales the name with the row height", () => {
    const render1 = renderBlock(booking(), 224);
    const block = render1.container.firstElementChild as HTMLElement;
    expect(block.style.fontSize).toBe("20px");
  });
});
