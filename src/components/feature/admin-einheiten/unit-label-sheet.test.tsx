import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";

vi.mock("qrcode", () => ({
  default: {
    toDataURL: vi.fn().mockResolvedValue("data:image/png;base64,QQ=="),
  },
}));

const { UnitLabelSheet } = await import("./unit-label-sheet");

afterEach(cleanup);

const unit = (n: number, code = `OM-BOX-${String(n).padStart(4, "0")}`) => ({
  id: String(n),
  code,
  label: `Einheit ${n}`,
  kind: "BOX" as const,
});

describe("UnitLabelSheet large layout (#758)", () => {
  it("breaks 13 units into two A4 pages of up to 12", async () => {
    const units = Array.from({ length: 13 }, (_, i) => unit(i + 1));
    const { container } = render(
      <UnitLabelSheet units={units} layout="large" filterable={false} />,
    );

    await waitFor(() =>
      expect(container.querySelectorAll("img")).toHaveLength(13),
    );
    const pages = container.querySelectorAll(".print\\:break-after-page");
    expect(pages).toHaveLength(2);
    expect(pages[0].children).toHaveLength(12);
    expect(pages[1].children).toHaveLength(1);
  });

  it("prints name and typeable id under the QR and sets the A4 page", () => {
    const { container } = render(
      <UnitLabelSheet units={[unit(12)]} layout="large" filterable={false} />,
    );
    expect(screen.getByText("Einheit 12")).toBeInTheDocument();
    expect(screen.getByText("box-0012")).toBeInTheDocument();
    expect(container.querySelector("style")?.textContent).toContain(
      "@page { size: A4; margin: 1cm; }",
    );
    expect(screen.queryByRole("button", { name: "Nur Regale" })).toBeNull();
  });

  it("marks a unit without short id instead of dropping it", () => {
    render(
      <UnitLabelSheet
        units={[unit(1, "Regal links")]}
        layout="large"
        filterable={false}
      />,
    );
    expect(screen.getByText("kein QR möglich")).toBeInTheDocument();
    expect(screen.getByText("Regal links")).toBeInTheDocument();
  });
});

describe("UnitLabelSheet QR codes (#1163)", () => {
  it("regenerates them when the units change", async () => {
    const toDataURL = vi.mocked((await import("qrcode")).default.toDataURL);
    const { rerender } = render(<UnitLabelSheet units={[unit(1)]} />);
    await screen.findByRole("img", { name: "OM-BOX-0001" });
    toDataURL.mockClear();

    rerender(<UnitLabelSheet units={[unit(1), unit(2)]} />);

    expect(
      await screen.findByRole("img", { name: "OM-BOX-0002" }),
    ).toBeInTheDocument();
    expect(toDataURL).toHaveBeenCalledTimes(2);
  });
});
