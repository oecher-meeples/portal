import { describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { listTagsForAdmin } = await import("./tag-admin-queries");

function row(
  id: string,
  type: string,
  name: string,
  displayName: string | null,
) {
  return {
    id,
    type,
    name,
    displayName,
    bggId: null,
    _count: { boardGames: 1 },
  };
}

describe("listTagsForAdmin", () => {
  it("flags tags of one type that show the same label", async () => {
    prismaMock.tag.findMany.mockResolvedValueOnce([
      row("t1", "MECHANIC", "Drafting", "Draften"),
      row("t2", "MECHANIC", "draften", null),
      row("t3", "CATEGORY", "Draften", null),
    ] as never);

    const rows = await listTagsForAdmin();

    expect(rows.map((tag) => tag.duplicateLabel)).toEqual([true, true, false]);
    expect(rows[0].titleCount).toBe(1);
  });
});
