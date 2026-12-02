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
