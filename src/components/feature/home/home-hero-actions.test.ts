import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockPermissionKeys, prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const getCurrentUserMock = vi.fn();
vi.mock("@/lib/auth/server", () => ({ getCurrentUser: getCurrentUserMock }));
vi.mock("@/lib/auth/action-guards", async () =>
  (await import("@/lib/__mocks__/action-guards")).currentUserGuards(),
);

const deleteBlobsMock = vi.fn();
vi.mock("@/lib/utils/blob-delete", () => ({
  deleteBlobs: (...args: unknown[]) => deleteBlobsMock(...args),
}));
vi.mock("@/lib/utils/blob-upload-token", () => ({
  createBlobUploadToken: vi.fn(),
}));

const { setHomeHeroImage, removeHomeHeroImage } =
  await import("./home-hero-actions");

beforeEach(() => {
  getCurrentUserMock.mockResolvedValue({ id: "user-1" });
  mockPermissionKeys("all");
});

describe("setHomeHeroImage (#704)", () => {
  it("stores the key and deletes the replaced image", async () => {
    prismaMock.siteSettings.findUnique.mockResolvedValue({
      heroImageKey: "site/old.png",
    } as never);

    const result = await setHomeHeroImage("site/new.png");

    expect(result).toEqual({ success: true });
    expect(prismaMock.siteSettings.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ update: { heroImageKey: "site/new.png" } }),
    );
    expect(deleteBlobsMock).toHaveBeenCalledWith(["site/old.png"]);
  });

  it("rejects a reference outside the site prefix", async () => {
    await expect(setHomeHeroImage("downloads/secret.pdf")).rejects.toThrow(
      "Ungültiger Dateiverweis.",
    );
    expect(prismaMock.siteSettings.upsert).not.toHaveBeenCalled();
  });
});

describe("removeHomeHeroImage", () => {
  it("clears the key and deletes the file", async () => {
    prismaMock.siteSettings.findUnique.mockResolvedValue({
      heroImageKey: "site/old.png",
    } as never);

    await removeHomeHeroImage();

    expect(prismaMock.siteSettings.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ update: { heroImageKey: null } }),
    );
    expect(deleteBlobsMock).toHaveBeenCalledWith(["site/old.png"]);
  });
});
