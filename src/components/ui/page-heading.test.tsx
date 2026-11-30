import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { PageHeading } from "./page-heading";

afterEach(() => {
  cleanup();
});

describe("PageHeading — inDevelopment (#799)", () => {
  it("zeigt den In-Entwicklung-Hinweis, wenn gesetzt", () => {
    render(<PageHeading eyebrow="Bring & Buy" title="Kasse" inDevelopment />);
    expect(screen.getByText("In Entwicklung")).toBeInTheDocument();
  });

  it("zeigt den Hinweis standardmäßig nicht", () => {
    render(<PageHeading eyebrow="Markt" title="Marktplatz" />);
    expect(screen.queryByText("In Entwicklung")).not.toBeInTheDocument();
  });
});
