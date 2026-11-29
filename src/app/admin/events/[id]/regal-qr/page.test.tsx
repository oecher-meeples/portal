import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
const requireAdminPermission = vi.fn();
vi.mock("@/lib/auth/session", () => ({
  requireAdminPermission: (...args: unknown[]) =>
    requireAdminPermission(...args),
}));
const collectEventLabelUnits = vi.fn();
vi.mock("@/lib/ludothek/event-label-units", () => ({
  collectEventLabelUnits: (...args: unknown[]) =>
    collectEventLabelUnits(...args),
}));
vi.mock("@/components/feature/admin-einheiten/unit-label-sheet", () => ({
  UnitLabelSheet: ({ units, layout }: { units: unknown[]; layout: string }) => (
    <p>{`sheet ${units.length} ${layout}`}</p>
  ),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

const { default: Page } = await import("./page");

beforeEach(() => {
  requireAdminPermission.mockResolvedValue(undefined);
});

describe("regal-qr page (#758)", () => {
  it("requires events:manage and renders the large sheet", async () => {
    prismaMock.event.findUnique.mockResolvedValue({
      title: "Spieletag",
    } as never);
    collectEventLabelUnits.mockResolvedValue([{ id: "1" }, { id: "2" }]);

    render(await Page({ params: Promise.resolve({ id: "e" }) }));

    expect(requireAdminPermission).toHaveBeenCalledWith("events:manage");
    expect(screen.getByText("sheet 2 large")).toBeInTheDocument();
  });

  it("explains an event without units", async () => {
    prismaMock.event.findUnique.mockResolvedValue({
      title: "Spieletag",
    } as never);
    collectEventLabelUnits.mockResolvedValue([]);

    render(await Page({ params: Promise.resolve({ id: "e" }) }));

    expect(screen.getByText(/Keine Einheiten zugewiesen/)).toBeInTheDocument();
  });

  it("404s for an unknown event", async () => {
    prismaMock.event.findUnique.mockResolvedValue(null);
    await expect(
      Page({ params: Promise.resolve({ id: "x" }) }),
    ).rejects.toThrow("NOT_FOUND");
  });
});
