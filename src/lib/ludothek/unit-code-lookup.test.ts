import { afterEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const {
  allocateUnitCode,
  changeUnitCode,
  findUnitIdByCode,
  isUnitCodeTaken,
  searchUnitsByAlias,
} = await import("./unit-code-lookup");

afterEach(() => {
  vi.resetAllMocks();
});

describe("findUnitIdByCode (#1120)", () => {
  it("prefers the current code", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue({ id: "u1" } as never);

    expect(await findUnitIdByCode("OM-E-0001")).toBe("u1");
    expect(prismaMock.storageUnitCodeAlias.findUnique).not.toHaveBeenCalled();
  });

  it("falls back to an alias", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(null);
    prismaMock.storageUnitCodeAlias.findUnique.mockResolvedValue({
      storageUnitId: "u2",
    } as never);

    expect(await findUnitIdByCode("OM-BOX-0007")).toBe("u2");
  });

  it("returns null when neither matches", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(null);
    prismaMock.storageUnitCodeAlias.findUnique.mockResolvedValue(null);

    expect(await findUnitIdByCode("OM-E-9999")).toBeNull();
  });
});

describe("isUnitCodeTaken (#1120)", () => {
  it("is taken by another unit's code", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue({ id: "u1" } as never);
    prismaMock.storageUnitCodeAlias.findUnique.mockResolvedValue(null);

    expect(await isUnitCodeTaken("OM-E-0001")).toBe(true);
    expect(await isUnitCodeTaken("OM-E-0001", undefined, "u1")).toBe(false);
  });

  it("is taken by another unit's alias, not by an own one", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(null);
    prismaMock.storageUnitCodeAlias.findUnique.mockResolvedValue({
      storageUnitId: "u2",
    } as never);

    expect(await isUnitCodeTaken("OM-BOX-0007")).toBe(true);
    expect(await isUnitCodeTaken("OM-BOX-0007", undefined, "u2")).toBe(false);
  });

  it("is free when unused", async () => {
    prismaMock.storageUnit.findUnique.mockResolvedValue(null);
    prismaMock.storageUnitCodeAlias.findUnique.mockResolvedValue(null);

    expect(await isUnitCodeTaken("OM-E-0042")).toBe(false);
  });
});

describe("allocateUnitCode (#1120)", () => {
  it("never reuses a code that lives on as an alias", async () => {
    prismaMock.storageUnit.findMany.mockResolvedValue([
      { code: "OM-E-0001" },
    ] as never);
    prismaMock.storageUnitCodeAlias.findMany.mockResolvedValue([
      { code: "OM-E-0002" },
    ] as never);

    expect(await allocateUnitCode()).toBe("OM-E-0003");
  });
});

describe("changeUnitCode (#1120)", () => {
  it("keeps the old code as alias and drops an own alias it reuses", async () => {
    await changeUnitCode(
      { id: "u1", code: "OM-E-0005" },
      "OM-E-0001",
      prismaMock as never,
    );

    expect(prismaMock.storageUnitCodeAlias.deleteMany).toHaveBeenCalledWith({
      where: { code: "OM-E-0001", storageUnitId: "u1" },
    });
    expect(prismaMock.storageUnit.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { code: "OM-E-0001" },
    });
    expect(prismaMock.storageUnitCodeAlias.create).toHaveBeenCalledWith({
      data: { code: "OM-E-0005", storageUnitId: "u1" },
    });
  });
});

describe("searchUnitsByAlias (#1120)", () => {
  it("finds active units by old code, prefix optional", async () => {
    prismaMock.storageUnitCodeAlias.findMany.mockResolvedValue([
      {
        code: "OM-BOX-0007",
        storageUnit: { id: "u1", code: "OM-E-0003", label: "Kiste" },
      },
      {
        code: "OM-SHELF-0002",
        storageUnit: { id: "u2", code: "OM-E-0004", label: "Regal" },
      },
    ] as never);

    expect(await searchUnitsByAlias("0007")).toEqual([
      { id: "u1", code: "OM-E-0003", label: "Kiste", alias: "OM-BOX-0007" },
    ]);
    expect(await searchUnitsByAlias("shelf-0002")).toEqual([
      { id: "u2", code: "OM-E-0004", label: "Regal", alias: "OM-SHELF-0002" },
    ]);
  });

  it("returns nothing for an empty query without querying", async () => {
    expect(await searchUnitsByAlias("  ")).toEqual([]);
    expect(prismaMock.storageUnitCodeAlias.findMany).not.toHaveBeenCalled();
  });
});
