import { describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const {
  createLanguage,
  deleteLanguage,
  listLanguages,
  renameLanguage,
  setMeepleLanguages,
} = await import("./languages");

describe("createLanguage", () => {
  it("rejects an empty name", async () => {
    expect(await createLanguage("  ")).toEqual({
      error: "Der Name darf nicht leer sein.",
    });
  });

  it("rejects a duplicate regardless of case", async () => {
    prismaMock.language.findFirst.mockResolvedValue({
      id: "l1",
      name: "Englisch",
    } as never);

    expect(await createLanguage("englisch")).toEqual({
      error: "„englisch“ gibt es bereits.",
    });
    expect(prismaMock.language.create).not.toHaveBeenCalled();
  });

  it("creates a new language", async () => {
    prismaMock.language.findFirst.mockResolvedValue(null);
    prismaMock.language.create.mockResolvedValue({ id: "l2" } as never);

    expect(await createLanguage("Latein")).toEqual({
      success: true,
      id: "l2",
    });
  });
});

describe("renameLanguage", () => {
  it("allows keeping the own name with different case", async () => {
    prismaMock.language.findFirst.mockResolvedValue({
      id: "l1",
      name: "englisch",
    } as never);

    expect(await renameLanguage("l1", "Englisch")).toEqual({ success: true });
    expect(prismaMock.language.update).toHaveBeenCalledWith({
      where: { id: "l1" },
      data: { name: "Englisch" },
    });
  });

  it("rejects a name taken by another language", async () => {
    prismaMock.language.findFirst.mockResolvedValue({
      id: "other",
      name: "Deutsch",
    } as never);

    expect(await renameLanguage("l1", "Deutsch")).toEqual({
      error: "„Deutsch“ gibt es bereits.",
    });
  });
});

describe("deleteLanguage", () => {
  it("deletes the language itself — the join rows cascade in the database", async () => {
    await deleteLanguage("l1");

    expect(prismaMock.language.deleteMany).toHaveBeenCalledWith({
      where: { id: "l1" },
    });
  });
});

describe("listLanguages", () => {
  it("maps the meeple count", async () => {
    prismaMock.language.findMany.mockResolvedValue([
      { id: "l1", name: "Deutsch", _count: { meeples: 3 } },
    ] as never);

    expect(await listLanguages()).toEqual([
      { id: "l1", name: "Deutsch", meepleCount: 3 },
    ]);
  });
});

describe("setMeepleLanguages", () => {
  it("reuses known languages, creates unknown ones and replaces the set", async () => {
    prismaMock.language.findFirst
      .mockResolvedValueOnce({ id: "l1", name: "Deutsch" } as never)
      .mockResolvedValueOnce(null);
    prismaMock.language.create.mockResolvedValue({ id: "l9" } as never);

    const result = await setMeepleLanguages("m1", [
      "deutsch",
      " Klingonisch ",
      "DEUTSCH",
      "",
    ]);

    expect(result).toEqual({ success: true });
    expect(prismaMock.language.create).toHaveBeenCalledWith({
      data: { name: "Klingonisch" },
    });
    expect(prismaMock.meepleLanguage.deleteMany).toHaveBeenCalledWith({
      where: { meepleId: "m1", languageId: { notIn: ["l1", "l9"] } },
    });
    expect(prismaMock.meepleLanguage.createMany).toHaveBeenCalledWith({
      data: [
        { meepleId: "m1", languageId: "l1" },
        { meepleId: "m1", languageId: "l9" },
      ],
      skipDuplicates: true,
    });
  });

  it("rejects an overlong name before touching the database", async () => {
    const result = await setMeepleLanguages("m1", ["x".repeat(41)]);

    expect("error" in result).toBe(true);
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });
});
