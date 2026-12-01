import { describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { listTitlesNeedingCorrection } = await import("./title-corrections");

function row(
  overrides: { imageUrl?: string | null; eans?: number; copies?: number } = {},
) {
  return {
    id: "t",
    slug: "t",
    title: "Titel",
    secondaryTitle: null,
    imageUrl: "imageUrl" in overrides ? overrides.imageUrl : "x.jpg",
    _count: { eans: overrides.eans ?? 1, copies: overrides.copies ?? 0 },
  };
}

describe("listTitlesNeedingCorrection (#893)", () => {
  it("only lists club titles and queries each criterion on its own — no BGG-ID criterion, archived copies excluded", async () => {
    prismaMock.boardGame.findMany.mockResolvedValue([]);

    await listTitlesNeedingCorrection();

    const where = prismaMock.boardGame.findMany.mock.calls[0]![0]!.where;
    expect(where).toEqual({
      copies: { some: { archivedAt: null } },
      OR: [
        { eans: { none: {} } },
        { imageUrl: null },
        { imageUrl: "" },
        { copies: { some: { versionId: null, archivedAt: null } } },
      ],
    });
  });

  it.each([
    ["no EAN", row({ eans: 0 }), ["noEan"]],
    ["no image", row({ imageUrl: null }), ["noImage"]],
    ["an empty image URL", row({ imageUrl: "" }), ["noImage"]],
    ["a copy without version", row({ copies: 2 }), ["copyWithoutVersion"]],
    [
      "everything at once",
      row({ eans: 0, imageUrl: null, copies: 1 }),
      ["noEan", "noImage", "copyWithoutVersion"],
    ],
  ])("names what is missing for %s", async (_label, dbRow, issues) => {
    prismaMock.boardGame.findMany.mockResolvedValue([dbRow] as never);

    const [result] = await listTitlesNeedingCorrection();

    expect(result!.issues).toEqual(issues);
    expect(result).not.toHaveProperty("_count");
  });
});
