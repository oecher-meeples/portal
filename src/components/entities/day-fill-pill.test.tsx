import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { DayFillPill } from "./day-fill-pill";

afterEach(cleanup);

describe("DayFillPill (#922)", () => {
  it("shows the percentage with absolute values for screen readers", () => {
    render(<DayFillPill fill={{ booked: 4, places: 5, percent: 80 }} />);

    const pill = screen.getByRole("img");
    expect(pill).toHaveTextContent("80 %");
    expect(pill).toHaveAttribute("aria-label", "80 %, 4 von 5 Plätzen besetzt");
    expect(pill).toHaveAttribute("title", "4 von 5 Plätzen besetzt");
  });

  it("shows a dash for days without planned places", () => {
    render(<DayFillPill fill={null} />);

    expect(screen.getByRole("img")).toHaveTextContent("–");
  });
});
