import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { resolveDisplayName } = await import("./resolve-display-name");
const { defaultDisplayName, MAX_DISPLAY_NAME_LENGTH } =
  await import("./display-name-rules");

describe("defaultDisplayName (#617)", () => {
  it("Vorname + Anfangsbuchstabe des Nachnamens", () => {
    expect(
      defaultDisplayName({
        firstName: "Jan",
        lastName: "herwig",
        memberNumber: 7,
      }),
    ).toBe("Jan H.");
  });

  it("nur Vorname oder nur Nachname unverändert", () => {
    expect(
      defaultDisplayName({ firstName: "Jan", lastName: null, memberNumber: 7 }),
    ).toBe("Jan");
    expect(
      defaultDisplayName({
        firstName: " ",
        lastName: "Herwig",
        memberNumber: 7,
      }),
    ).toBe("Herwig");
  });

  it("ohne Namen die Mitgliedsnummer", () => {
    expect(
      defaultDisplayName({ firstName: null, lastName: null, memberNumber: 42 }),
    ).toBe("42");
  });
});

describe("resolveDisplayName (#617)", () => {
  beforeEach(() => {
    prismaMock.meeple.findUniqueOrThrow.mockResolvedValue({
      memberNumber: 1234,
      member: { firstName: "Jan", lastName: "Herwig" },
    } as never);
    prismaMock.meeple.findFirst.mockResolvedValue(null);
  });

  it("übernimmt einen gesetzten Namen getrimmt, ohne Eindeutigkeitsprüfung", async () => {
    expect(await resolveDisplayName("m1", "  Würfelwurm ")).toEqual({
      value: "Würfelwurm",
    });
    expect(prismaMock.meeple.findFirst).not.toHaveBeenCalled();
  });

  it("lehnt zu lange Namen ab", async () => {
    const result = await resolveDisplayName(
      "m1",
      "x".repeat(MAX_DISPLAY_NAME_LENGTH + 1),
    );
    expect(result).toHaveProperty("error");
  });

  it("berechnet bei leerem Feld den Standardwert", async () => {
    expect(await resolveDisplayName("m1", "  ")).toEqual({ value: "Jan H." });
  });

  it("hängt bei Duplikat die Nummer an; das eigene Meeple zählt nicht", async () => {
    prismaMock.meeple.findFirst.mockResolvedValue({ id: "other" } as never);

    expect(await resolveDisplayName("m1", "")).toEqual({
      value: "Jan H. (1234)",
    });
    expect(prismaMock.meeple.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { displayName: "Jan H.", id: { not: "m1" } },
      }),
    );
  });

  it("Systemkonto ohne Member fällt auf die Nummer", async () => {
    prismaMock.meeple.findUniqueOrThrow.mockResolvedValue({
      memberNumber: 9,
      member: null,
    } as never);

    expect(await resolveDisplayName("m1", "")).toEqual({ value: "9" });
  });
});
