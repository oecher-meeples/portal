import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";
import type { DbClient } from "@/lib/utils/prisma";
import { nextDisplayLanguage } from "./game-copy-display-language";

const previous = { versionId: "v1", displayLanguage: "French" };

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.boardGameVersion.findUnique.mockResolvedValue({
    languages: ["English", "French"],
  } as never);
});

const next = (
  requested: string | null | undefined,
  nextVersionId?: string | null,
) =>
  nextDisplayLanguage(prismaMock as unknown as DbClient, {
    requested,
    nextVersionId,
    previous,
  });

describe("nextDisplayLanguage (#1063)", () => {
  it("changes nothing when neither choice nor edition changes", async () => {
    expect(await next(undefined)).toBeUndefined();
  });

  it("stores a language of the edition", async () => {
    expect(await next("English")).toBe("English");
  });

  it("drops a language the edition does not have", async () => {
    expect(await next("Polish")).toBeNull();
  });

  it("keeps the previous choice across a fitting new edition", async () => {
    expect(await next(undefined, "v2")).toBe("French");
  });

  it("drops the previous choice with an unfitting edition", async () => {
    prismaMock.boardGameVersion.findUnique.mockResolvedValue({
      languages: ["German", "English"],
    } as never);
    expect(await next(undefined, "v2")).toBeNull();
  });

  it("clears without edition or on request", async () => {
    expect(await next(undefined, null)).toBeNull();
    expect(await next(null)).toBeNull();
    expect(prismaMock.boardGameVersion.findUnique).not.toHaveBeenCalled();
  });
});
