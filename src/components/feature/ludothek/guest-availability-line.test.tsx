import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { GuestAvailabilityLine } from "./guest-availability-line";

afterEach(cleanup);

const EVENT = {
  kind: "event" as const,
  total: 2,
  inRoom: 2,
  available: 0,
  shelfLabels: ["Regal A"],
};

describe("GuestAvailabilityLine (#722)", () => {
  it("appends the predicted return time when copies are on loan", () => {
    render(
      <GuestAvailabilityLine
        availability={{
          ...EVENT,
          nextReturnAt: new Date("2027-05-10T13:40:00"),
        }}
      />,
    );

    expect(
      screen.getByText(
        /0 von 2 verfügbar \(Regal A\) \(voraussichtlich ab \d{2}:\d{2}\)/,
      ),
    ).toBeTruthy();
  });

  it("omits the clause without a prediction", () => {
    render(
      <GuestAvailabilityLine availability={{ ...EVENT, nextReturnAt: null }} />,
    );

    expect(screen.getByText("0 von 2 verfügbar (Regal A)")).toBeTruthy();
  });

  it("omits the clause when everything is available", () => {
    render(
      <GuestAvailabilityLine
        availability={{ ...EVENT, available: 2, nextReturnAt: new Date() }}
      />,
    );

    expect(screen.getByText("2 von 2 verfügbar (Regal A)")).toBeTruthy();
  });

  it("shows a plain count outside events", () => {
    render(
      <GuestAvailabilityLine availability={{ kind: "plain", total: 1 }} />,
    );
    expect(screen.getByText("1 Exemplar")).toBeTruthy();
  });
});
