import { afterEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { requireUnitAcceptsGames, requireUnitParentChangeAllowed } =
  await import("./unit-guards");

type UnitRow = {
  label: string;
  locked?: boolean;
  acceptsGames?: boolean;
  parentUnitId?: string | null;
};

function units(rows: Record<string, UnitRow>) {
  prismaMock.storageUnit.findUnique.mockImplementation((async (args: {
    where: { id: string };
  }) => {
    const row = rows[args.where.id];
    return row
      ? { locked: false, acceptsGames: true, parentUnitId: null, ...row }
      : null;
  }) as never);
}

afterEach(() => {
  vi.resetAllMocks();
});

describe("requireUnitParentChangeAllowed (#1113)", () => {
  it("refuses to move a locked unit", async () => {
    units({ box: { label: "Box", locked: true } });

    await expect(
      requireUnitParentChangeAllowed(prismaMock as never, "box", "regal"),
    ).rejects.toThrow("„Box“ ist gesperrt und lässt sich nicht umlagern.");
  });

  it("refuses to move a unit into a locked one", async () => {
    units({ box: { label: "Box" }, tresor: { label: "Tresor", locked: true } });

    await expect(
      requireUnitParentChangeAllowed(prismaMock as never, "box", "tresor"),
    ).rejects.toThrow("„Tresor“ ist gesperrt, es kommt keine Einheit hinein.");
  });

  it("lets a locked unit keep its parent (no change)", async () => {
    units({ box: { label: "Box", locked: true, parentUnitId: "regal" } });

    await expect(
      requireUnitParentChangeAllowed(prismaMock as never, "box", "regal"),
    ).resolves.toBeUndefined();
  });

  it("allows a free unit into a free one and to the top level", async () => {
    units({ box: { label: "Box" }, regal: { label: "Regal" } });

    await expect(
      requireUnitParentChangeAllowed(prismaMock as never, "box", "regal"),
    ).resolves.toBeUndefined();
    await expect(
      requireUnitParentChangeAllowed(prismaMock as never, "box", null),
    ).resolves.toBeUndefined();
  });
});

describe("requireUnitAcceptsGames (#1113)", () => {
  it("refuses a new game in a unit that takes none", async () => {
    units({ deko: { label: "Deko", acceptsGames: false } });

    await expect(
      requireUnitAcceptsGames(prismaMock as never, "deko", "box"),
    ).rejects.toThrow("„Deko“ nimmt keine Spiele auf.");
  });

  it("lets a game stay where it already is", async () => {
    units({ deko: { label: "Deko", acceptsGames: false } });

    await expect(
      requireUnitAcceptsGames(prismaMock as never, "deko", "deko"),
    ).resolves.toBeUndefined();
  });

  it("allows a game into a locked unit", async () => {
    units({ tresor: { label: "Tresor", locked: true } });

    await expect(
      requireUnitAcceptsGames(prismaMock as never, "tresor", null),
    ).resolves.toBeUndefined();
  });
});
