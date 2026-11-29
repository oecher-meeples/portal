import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { withCronRunLog, loadRecentCronRuns, CRON_RUN_LOG_KEEP } =
  await import("./cron-run-log");

beforeEach(() => {
  prismaMock.cronRunLog.findMany.mockResolvedValue([]);
});

describe("withCronRunLog (#714)", () => {
  it("logs the summary of a successful run and returns it", async () => {
    const result = await withCronRunLog("year-turn", async () => ({
      holdings: { deleted: 3 },
    }));

    expect(result).toEqual({ holdings: { deleted: 3 } });
    expect(prismaMock.cronRunLog.create).toHaveBeenCalledWith({
      data: { jobName: "year-turn", summary: { holdings: { deleted: 3 } } },
    });
  });

  it("logs the error text of a failed run and rethrows", async () => {
    await expect(
      withCronRunLog("market-digest", async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");

    expect(prismaMock.cronRunLog.create).toHaveBeenCalledWith({
      data: { jobName: "market-digest", error: "boom" },
    });
  });

  it("keeps only the latest runs per job", async () => {
    prismaMock.cronRunLog.findMany.mockResolvedValue([
      { id: "old-1" },
      { id: "old-2" },
    ] as never);

    await withCronRunLog("year-turn", async () => ({}));

    expect(prismaMock.cronRunLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { jobName: "year-turn" },
        skip: CRON_RUN_LOG_KEEP,
      }),
    );
    expect(prismaMock.cronRunLog.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["old-1", "old-2"] } },
    });
  });

  it("does not fail the job when the log write fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    prismaMock.cronRunLog.create.mockRejectedValue(new Error("db down"));

    await expect(
      withCronRunLog("year-turn", async () => ({ a: 1 })),
    ).resolves.toEqual({ a: 1 });
  });
});

describe("loadRecentCronRuns", () => {
  it("returns one group per known job", async () => {
    const groups = await loadRecentCronRuns();
    expect(groups.map((group) => group.jobName)).toEqual([
      "year-turn",
      "instagram-queue",
      "market-digest",
      "private-collection-import",
    ]);
  });
});
