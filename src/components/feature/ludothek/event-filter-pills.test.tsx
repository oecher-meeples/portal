import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { EventFilterPills } from "./event-filter-pills";

afterEach(cleanup);

const href = (patch: Record<string, string | undefined>) =>
  `/ludothek?${new URLSearchParams(
    Object.entries(patch).flatMap(([k, v]) => (v ? [[k, v]] : [])),
  )}`;

describe("EventFilterPills (#727)", () => {
  it("links each pill to the inverted deviation param", () => {
    render(<EventFilterPills href={href} filters={{}} />);

    expect(
      screen.getByRole("link", { name: "Nur Event-Spiele anzeigen" }),
    ).toHaveProperty("href", expect.stringContaining("alleSpiele=1"));
    expect(screen.getByRole("link", { name: "Verfügbare" })).toHaveProperty(
      "href",
      expect.stringContaining("ohneVerfuegbare=1"),
    );
    expect(screen.getByRole("link", { name: "Ausgeliehene" })).toHaveProperty(
      "href",
      expect.stringContaining("mitAusgeliehenen=1"),
    );
  });

  it("clears the param when a deviation is toggled back to the default", () => {
    render(
      <EventFilterPills
        href={href}
        filters={{ showAllGames: true, hideAvailable: true, showLoaned: true }}
      />,
    );

    for (const name of ["Nur Event-Spiele anzeigen", "Verfügbare"]) {
      expect(screen.getByRole("link", { name })).toHaveProperty(
        "href",
        expect.not.stringContaining("=1"),
      );
    }
    expect(screen.getByRole("link", { name: "Ausgeliehene" })).toHaveProperty(
      "href",
      expect.not.stringContaining("mitAusgeliehenen"),
    );
  });
});
