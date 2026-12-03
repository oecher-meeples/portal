import { describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { listCorrectionTitles } = await import("./title-corrections");

describe("listCorrectionTitles (#1010)", () => {
  it("lädt Vereinstitel, sichtbare Privattitel und Titel ohne Exemplare ohne Stubs", async () => {
    prismaMock.boardGame.findMany.mockResolvedValue([]);

    await listCorrectionTitles();

    const args = prismaMock.boardGame.findMany.mock.calls[0]![0]!;
    expect(args.where).toMatchObject({
      OR: [
        { copies: { some: { archivedAt: null } } },
        {
          privateCollectionEntries: {
            some: { meeple: { privateCollectionVisible: true } },
          },
        },
        {
          AND: [
            { copies: { none: { archivedAt: null } } },
            { privateCollectionEntries: { none: {} } },
            { OR: expect.any(Array) },
          ],
        },
      ],
    });
    // Unsichtbare Sammlungen kommen auch nicht als Exemplarzeile mit.
    expect(args.select!.privateCollectionEntries).toMatchObject({
      where: { meeple: { privateCollectionVisible: true } },
    });
  });

  it("bereitet Namen, EANs, Versionen und Exemplare auf", async () => {
    prismaMock.boardGame.findMany.mockResolvedValue([
      {
        id: "t",
        slug: "t",
        title: "Titel",
        secondaryTitle: null,
        bggId: null,
        imageUrl: "",
        alternateNames: [{ name: "Anderer Name" }],
        eans: [{ ean: "4002051694104" }],
        versions: [
          {
            id: "v",
            name: null,
            yearPublished: 2017,
            languages: ["German"],
            publishers: [{ contributor: { name: "Pegasus" } }],
          },
        ],
        copies: [{ id: "c", acquiredOn: new Date("2024-03-05T00:00:00.000Z") }],
        privateCollectionEntries: [
          { id: "p", privateInventoryNumber: 3, versionId: null },
        ],
      },
    ] as never);

    const [row] = await listCorrectionTitles();

    expect(row).toMatchObject({
      imageUrl: null,
      alternateNames: ["Anderer Name"],
      eans: ["4002051694104"],
      versions: [{ id: "v", label: "Pegasus · German (2017)" }],
      copies: [{ id: "c", acquiredOn: "2024-03-05" }],
      privateCopies: [{ id: "p", privateInventoryNumber: 3 }],
    });
  });
});
