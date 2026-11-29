import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { CronRunLogSection } from "./cron-run-log-section";

afterEach(cleanup);

describe("CronRunLogSection (#714)", () => {
  it("shows summary of ok runs, error text of failed runs and empty hints", () => {
    render(
      <CronRunLogSection
        groups={[
          {
            jobName: "year-turn",
            runs: [
              {
                id: "1",
                runAt: new Date("2027-01-02T02:00:00Z"),
                summary: { holdings: { deleted: 3 } },
                error: null,
              },
            ],
          },
          {
            jobName: "market-digest",
            runs: [
              {
                id: "2",
                runAt: new Date("2027-01-02T17:00:00Z"),
                summary: null,
                error: "boom",
              },
            ],
          },
          { jobName: "instagram-queue", runs: [] },
        ]}
      />,
    );

    expect(screen.getByText(/"deleted": 3/)).toBeInTheDocument();
    expect(screen.getByText("boom")).toBeInTheDocument();
    expect(screen.getByText("Fehler")).toBeInTheDocument();
    expect(
      screen.getByText("Noch kein Lauf protokolliert."),
    ).toBeInTheDocument();
  });
});
