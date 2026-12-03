import { describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { getNewsUpcomingCount, setNewsUpcomingCount } =
  await import("./news-settings");

describe("news settings (#979)", () => {
  it("reads the count from the singleton row (default 3 from the schema)", async () => {
    prismaMock.siteSettings.upsert.mockResolvedValue({
      newsUpcomingCount: 3,
    } as never);

    expect(await getNewsUpcomingCount()).toBe(3);
    expect(prismaMock.siteSettings.upsert).toHaveBeenCalledWith({
      where: { id: "singleton" },
      update: {},
      create: { id: "singleton" },
    });
  });

  it("writes the count to the singleton row", async () => {
    await setNewsUpcomingCount(6);

    expect(prismaMock.siteSettings.upsert).toHaveBeenCalledWith({
      where: { id: "singleton" },
      update: { newsUpcomingCount: 6 },
      create: { id: "singleton", newsUpcomingCount: 6 },
    });
  });
});
