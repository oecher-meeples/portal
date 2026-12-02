import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { HelperPhasePill } from "./helper-phase-pill";
import { HELPER_PHASE_LABELS } from "@/lib/events/helper-phase";

afterEach(cleanup);

describe("HelperPhasePill (#918)", () => {
  it.each(Object.entries(HELPER_PHASE_LABELS))(
    "shows the shared label for %s, neutral (no warning/success tone)",
    (phase, label) => {
      render(<HelperPhasePill phase={phase as never} />);

      const pill = screen.getByText(label);
      expect(pill.parentElement?.className).not.toMatch(/amber|emerald/);
    },
  );
});
