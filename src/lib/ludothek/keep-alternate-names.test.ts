import { describe, expect, it } from "vitest";
import { prismaMock, prismaTxMock } from "@/lib/__mocks__/prisma";
import { keepAsAlternateNames } from "./keep-alternate-names";

describe("keepAsAlternateNames", () => {
  it("creates only names that are neither title nor already known", async () => {
    prismaMock.boardGameAlternateName.findMany.mockResolvedValue([
      { name: "Zoo-Spiel" },
    ] as never);

    await keepAsAlternateNames(
      prismaTxMock,
      "g1",
      ["Arche Nova", "zoo-spiel", " Ark Nova ", "ark nova", ""],
      ["Arche Nova", null],
    );

    expect(prismaMock.boardGameAlternateName.createMany).toHaveBeenCalledWith({
      data: [{ boardGameId: "g1", name: "Ark Nova" }],
    });
  });

  it("writes nothing without candidates or missing names", async () => {
    await keepAsAlternateNames(prismaTxMock, "g1", [], ["A"]);
    prismaMock.boardGameAlternateName.findMany.mockResolvedValue([] as never);
    await keepAsAlternateNames(prismaTxMock, "g1", ["A"], ["A"]);

    expect(prismaMock.boardGameAlternateName.createMany).not.toHaveBeenCalled();
  });
});
