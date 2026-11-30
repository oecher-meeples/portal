import { describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/utils/blob-access", () => ({
  signedBlobUrlOrNull: (key: string | null | undefined) =>
    key ? `https://blob.test/${key}?sig=1` : null,
}));

const { getHomeHeroImageUrl, replaceHomeHeroImageKey } =
  await import("./home-hero");

describe("getHomeHeroImageUrl (#704)", () => {
  it("is null while no image was uploaded", async () => {
    prismaMock.siteSettings.findUnique.mockResolvedValue(null);

    expect(await getHomeHeroImageUrl()).toBeNull();
  });

  it("returns the display URL of the stored key", async () => {
    prismaMock.siteSettings.findUnique.mockResolvedValue({
      heroImageKey: "site/hero.png",
    } as never);

    expect(await getHomeHeroImageUrl()).toBe(
      "https://blob.test/site/hero.png?sig=1",
    );
  });
});

describe("replaceHomeHeroImageKey", () => {
  it("stores the new key and hands back the previous one", async () => {
    prismaMock.siteSettings.findUnique.mockResolvedValue({
      heroImageKey: "site/old.png",
    } as never);

    const previous = await replaceHomeHeroImageKey("site/new.png");

    expect(previous).toBe("site/old.png");
    expect(prismaMock.siteSettings.upsert).toHaveBeenCalledWith({
      where: { id: "singleton" },
      update: { heroImageKey: "site/new.png" },
      create: { id: "singleton", heroImageKey: "site/new.png" },
    });
  });

  it("returns null when there was no previous image", async () => {
    prismaMock.siteSettings.findUnique.mockResolvedValue(null);

    expect(await replaceHomeHeroImageKey(null)).toBeNull();
  });
});
