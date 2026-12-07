import { afterEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { resolveShortId } = await import("./resolve");

const ADMIN = { canManageGames: true };
const GUEST = { canManageGames: false };

afterEach(() => {
  vi.clearAllMocks();
});

describe("resolveShortId — inv", () => {
  it("redirects a known copy to its game page with the copy preselected", async () => {
    prismaMock.gameCopy.findUnique.mockResolvedValue({
      id: "copy-1",
      boardGame: { slug: "ark-nova" },
    } as never);

    const result = await resolveShortId("inv-123", GUEST);

    expect(result).toEqual({
      kind: "redirect",
      href: "/ludothek/ark-nova/inv-123",
    });
    expect(prismaMock.gameCopy.findUnique).toHaveBeenCalledWith({
      where: { inventoryNumber: 123 },
      select: { id: true, boardGame: { select: { slug: true } } },
    });
  });

  it("accepts a full short URL", async () => {
    prismaMock.gameCopy.findUnique.mockResolvedValue({
      boardGame: { slug: "azul" },
    } as never);

    const result = await resolveShortId(
      "https://short.oecher-meeples.org/id/inv-7",
      GUEST,
    );

    expect(result).toEqual({ kind: "redirect", href: "/ludothek/azul/inv-7" });
  });

  it("sends a manager to the create dialog for an unknown number", async () => {
    prismaMock.gameCopy.findUnique.mockResolvedValue(null);

    const result = await resolveShortId("inv-123", ADMIN);

    expect(result).toEqual({ kind: "redirect", href: "/ludothek?neu=inv-123" });
  });

  it("sends everyone else to the ludothek search for an unknown number", async () => {
    prismaMock.gameCopy.findUnique.mockResolvedValue(null);

    const result = await resolveShortId("inv-123", GUEST);

    expect(result).toEqual({ kind: "redirect", href: "/ludothek?q=123" });
  });
});

describe("resolveShortId — units (#1120)", () => {
  function unitByCode(codes: Record<string, string>) {
    prismaMock.storageUnit.findUnique.mockImplementation((async (args: {
      where: { code?: string; id?: string };
    }) => {
      if (args.where.code) {
        const id = codes[args.where.code];
        return id ? { id } : null;
      }
      const code = Object.keys(codes).find(
        (key) => codes[key] === args.where.id,
      );
      return code ? { code } : null;
    }) as never);
  }

  it("redirects a known unit to the filtered ludothek", async () => {
    unitByCode({ "OM-E-0001": "unit-1" });

    const result = await resolveShortId("e-0001", GUEST);

    expect(result).toEqual({
      kind: "redirect",
      href: "/ludothek?einheit=e-0001",
    });
  });

  it.each(["box-0007", "shelf-0012"])(
    "resolves the old label %s via its alias to the current code",
    async (slug) => {
      unitByCode({ "OM-E-0003": "unit-1" });
      prismaMock.storageUnitCodeAlias.findUnique.mockResolvedValue({
        storageUnitId: "unit-1",
      } as never);

      const result = await resolveShortId(slug, GUEST);

      expect(result).toEqual({
        kind: "redirect",
        href: "/ludothek?einheit=e-0003",
      });
    },
  );

  it("sends a manager to the unit create dialog for an unknown e- code", async () => {
    unitByCode({});
    prismaMock.storageUnitCodeAlias.findUnique.mockResolvedValue(null);

    const result = await resolveShortId("e-0042", ADMIN);

    expect(result).toEqual({
      kind: "redirect",
      href: "/admin/einheiten?neu=e-0042",
    });
  });

  it("does not offer to create a unit for an unknown old prefix", async () => {
    unitByCode({});
    prismaMock.storageUnitCodeAlias.findUnique.mockResolvedValue(null);

    const result = await resolveShortId("box-0042", ADMIN);

    expect(result).toEqual({ kind: "not-found" });
  });

  it("is not found for everyone else", async () => {
    unitByCode({});
    prismaMock.storageUnitCodeAlias.findUnique.mockResolvedValue(null);

    const result = await resolveShortId("e-0042", GUEST);

    expect(result).toEqual({ kind: "not-found" });
  });
});

describe("resolveShortId — not found", () => {
  it.each(["xyz-1", "inv-abc", "", "meeple-abc"])(
    "returns not-found for %s without querying",
    async (raw) => {
      const result = await resolveShortId(raw, ADMIN);

      expect(result).toEqual({ kind: "not-found" });
      expect(prismaMock.gameCopy.findUnique).not.toHaveBeenCalled();
      expect(prismaMock.storageUnit.findUnique).not.toHaveBeenCalled();
    },
  );
});
