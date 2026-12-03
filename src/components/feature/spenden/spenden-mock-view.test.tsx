import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SpendenMockView } from "@/components/feature/spenden/spenden-mock-view";

afterEach(cleanup);

describe("SpendenMockView (#267)", () => {
  it("links the PayPal button to paypal.me with the preselected amount in a new tab", () => {
    render(<SpendenMockView />);

    const link = screen.getByRole("button", { name: "Mit PayPal spenden" });
    expect(link).toHaveAttribute(
      "href",
      "https://paypal.me/oechermeeples/15EUR",
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it.each([
    ["5 €", "https://paypal.me/oechermeeples/5EUR"],
    ["30 €", "https://paypal.me/oechermeeples/30EUR"],
    ["Frei", "https://paypal.me/oechermeeples"],
  ])("sets the PayPal link for %s (#509)", (label, href) => {
    render(<SpendenMockView />);

    fireEvent.click(screen.getByText(label));

    expect(
      screen.getByRole("button", { name: "Mit PayPal spenden" }),
    ).toHaveAttribute("href", href);
  });

  it("has no name field anymore", () => {
    render(<SpendenMockView />);

    expect(screen.queryByText("Name (optional)")).not.toBeInTheDocument();
  });

  it("shows a 'Spiele spenden' card with a mailto link to the club address", () => {
    render(<SpendenMockView />);

    expect(screen.getByText("Spiele spenden")).toBeInTheDocument();
    const link = screen.getByRole("button", {
      name: "spenden@oecher-meeples.org",
    });
    expect(link).toHaveAttribute("href", "mailto:spenden@oecher-meeples.org");
  });

  // #421: echte, altersbasierte Beitragsarten statt veralteter Mock-Werte,
  // keine falsche "Aufnahme auf Einladung"-Zeile mehr.
  it("shows the real, age-based contribution categories instead of the old mock values", () => {
    render(<SpendenMockView />);

    expect(screen.getByText("0 € / Jahr")).toBeInTheDocument();
    expect(screen.getByText("12 € / Jahr")).toBeInTheDocument();
    expect(screen.getByText("36 € / Jahr")).toBeInTheDocument();
    expect(screen.queryByText("Aufnahme")).not.toBeInTheDocument();
    expect(
      screen.queryByText("auf Einladung eines Mitglieds"),
    ).not.toBeInTheDocument();
  });

  it("zeigt den Überweisungs-Block nur mit hinterlegter Bankverbindung (#784)", () => {
    const { rerender } = render(<SpendenMockView bankAccount={null} />);
    expect(
      screen.queryByText("Per Überweisung spenden"),
    ).not.toBeInTheDocument();

    rerender(
      <SpendenMockView
        bankAccount={{
          accountHolder: "Oecher Meeples e. V.",
          iban: "DE89370400440532013000",
          bic: "COBADEFF370",
        }}
      />,
    );

    expect(screen.getByText("Per Überweisung spenden")).toBeInTheDocument();
    expect(screen.getByText("DE89 3704 0044 0532 0130 00")).toBeInTheDocument();
    expect(screen.getByText("COBADEFF370")).toBeInTheDocument();
    expect(screen.getByText("Oecher Meeples e. V.")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "IBAN kopieren" }),
    ).toBeInTheDocument();
  });
});
