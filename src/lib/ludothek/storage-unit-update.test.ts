import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { updateStorageUnitDetails } = await import("./storage-unit-update");

function existingUnit(kind = "BOX", code = "OM-E-0001") {
  prismaMock.storageUnit.findUnique.mockImplementation((async (args: {
    where: { id?: string; code?: string };
  }) => (args.where.id ? { id: "u1", code, kind } : null)) as never);
}

beforeEach(() => {
  prismaMock.$transaction.mockImplementation((async (
    run: (tx: typeof prismaMock) => Promise<unknown>,
  ) => run(prismaMock)) as never);
  prismaMock.storageUnitCodeAlias.findUnique.mockResolvedValue(null);
});

afterEach(() => {
  vi.resetAllMocks();
});

describe("updateStorageUnitDetails (#1120)", () => {
  it("changes the code and keeps the old one as alias", async () => {
    existingUnit();

    const result = await updateStorageUnitDetails("u1", {
      label: "Kiste",
      code: "e-0009",
    });

    expect(result).toEqual({ success: true });
    expect(prismaMock.storageUnitCodeAlias.create).toHaveBeenCalledWith({
      data: { code: "OM-E-0001", storageUnitId: "u1" },
    });
    expect(prismaMock.storageUnit.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: { code: "OM-E-0009" },
    });
  });

  it("rejects a code that is taken as another unit's alias", async () => {
    existingUnit();
    prismaMock.storageUnitCodeAlias.findUnique.mockResolvedValue({
      storageUnitId: "u2",
    } as never);

    const result = await updateStorageUnitDetails("u1", {
      label: "Kiste",
      code: "OM-BOX-0007",
    });

    expect(result).toEqual({
      error: "Der Code „OM-BOX-0007“ ist bereits vergeben.",
    });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("changes the kind and leaves the code alone", async () => {
    existingUnit();

    await updateStorageUnitDetails("u1", {
      label: "Fach",
      kind: "COMPARTMENT",
    });

    expect(prismaMock.storageUnitCodeAlias.create).not.toHaveBeenCalled();
    expect(prismaMock.storageUnit.update).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: expect.objectContaining({ kind: "COMPARTMENT", label: "Fach" }),
    });
  });

  it.each([
    ["BOX", "EVENT"],
    ["EVENT", "BOX"],
  ] as const)("refuses to change the kind %s to %s", async (from, to) => {
    existingUnit(from);

    const result = await updateStorageUnitDetails("u1", {
      label: "X",
      kind: to,
    });

    expect(result).toEqual({
      error: "Die Art einer Event-Einheit lässt sich nicht ändern.",
    });
  });

  it("requires a label", async () => {
    expect(await updateStorageUnitDetails("u1", { label: " " })).toEqual({
      error: "Bitte ein Label angeben.",
    });
  });
});
