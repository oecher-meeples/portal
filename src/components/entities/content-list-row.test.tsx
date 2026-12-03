import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ContentListRow } from "@/components/entities/content-list-row";
import type { ContentItem } from "@/lib/content/content-types";

afterEach(cleanup);

const item: Omit<ContentItem, "body"> = {
  slug: "spielefest",
  type: "blog",
  title: "Spielefest",
  excerpt: "Plakat",
  date: "2026-12-01",
  coverImageUrl: "https://example.org/plakat.png",
};

describe("ContentListRow — Titelbild (#912)", () => {
  it("fits the cover into the square field without cropping", () => {
    render(<ContentListRow item={item} />);

    const image = screen.getByAltText("Spielefest");
    expect(image).toHaveClass("object-contain");
    expect(image).not.toHaveClass("object-cover");
  });

  it("keeps the square field, so row heights stay uniform", () => {
    const { container } = render(<ContentListRow item={item} />);

    expect(container.querySelector(".aspect-square")).not.toBeNull();
  });
});
describe("ContentListRow — Ort unter dem Titel (#1007)", () => {
  it("links the location to Google Maps and keeps the excerpt's line breaks", () => {
    const { container } = render(
      <ContentListRow
        item={{
          ...item,
          type: "termin",
          placeholder: true,
          location: "Vereinsheim Aachen",
          excerpt: "eins\nzwei",
        }}
      />,
    );

    expect(
      screen.getByRole("link", {
        name: "Vereinsheim Aachen in Google Maps öffnen",
      }),
    ).toBeInTheDocument();
    expect(container.querySelector("p")).toHaveClass("whitespace-pre-line");
  });
});

describe("ContentListRow — Links im Auszug (#1007)", () => {
  it("renders an address in the excerpt as a link, also on info cards", () => {
    render(
      <ContentListRow
        item={{
          ...item,
          type: "termin",
          placeholder: true,
          excerpt: "Infos: https://example.org/info.",
        }}
      />,
    );

    const link = screen.getByRole("link", {
      name: "https://example.org/info",
    });
    expect(link).toHaveAttribute("href", "https://example.org/info");
    expect(link).toHaveClass("pointer-events-auto");
  });
});
