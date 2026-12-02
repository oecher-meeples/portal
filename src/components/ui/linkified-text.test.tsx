import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { LinkifiedText } from "./linkified-text";

afterEach(cleanup);

describe("LinkifiedText (#1007)", () => {
  it("renders addresses as links opening in a new tab", () => {
    render(<LinkifiedText text="Infos: https://example.org/info. Bis dann" />);

    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "https://example.org/info");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("renders no link for plain text", () => {
    render(<LinkifiedText text="javascript:alert(1)" />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
