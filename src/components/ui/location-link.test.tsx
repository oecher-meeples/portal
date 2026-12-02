import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { LocationLink } from "./location-link";

afterEach(cleanup);

describe("LocationLink (#1007)", () => {
  it("links the location to a Google Maps search in a new tab", () => {
    render(<LocationLink location="Haus, Straße 1 & Co" />);

    const link = screen.getByRole("link");
    expect(link).toHaveAttribute(
      "href",
      "https://www.google.com/maps/search/?api=1&query=Haus%2C%20Stra%C3%9Fe%201%20%26%20Co",
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveTextContent("Haus, Straße 1 & Co");
  });

  it("uses an address contained in the location instead of a map search", () => {
    render(<LocationLink location="https://meet.example.org/raum" />);

    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "https://meet.example.org/raum",
    );
  });
});
