import { describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { listRecentEvents, resolveSelectedEvent } =
  await import("./event-selection");

const NOW = new Date("2027-05-10T12:00:00Z");
const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const ev = (id: string, start: string, end: string | null) => ({
  id,
  title: id,
  startsAt: day(start),
  endsAt: end ? day(end) : null,
});

describe("listRecentEvents (#741)", () => {
  it("asks for at most 10 non-draft events, newest first", async () => {
    prismaMock.event.findMany.mockResolvedValue([] as never);

    await listRecentEvents();

    expect(prismaMock.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { visibility: { not: "DRAFT" } },
        orderBy: { startsAt: "desc" },
        take: 10,
      }),
    );
  });

  it("includes drafts on request (Event-Test, #742)", async () => {
    prismaMock.event.findMany.mockResolvedValue([] as never);

    await listRecentEvents(1, { includeDrafts: true });

    expect(prismaMock.event.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: {}, take: 1 }),
    );
  });
});

describe("resolveSelectedEvent (#741, #737)", () => {
  const running = ev("running", "2027-05-10", "2027-05-11");
  const next = ev("next", "2027-06-01", "2027-06-02");
  const later = ev("later", "2027-06-05", "2027-06-06");
  const lastEnded = ev("last", "2027-04-30", "2027-05-01");
  const olderEnded = ev("older", "2027-04-20", "2027-04-21");
  const farFuture = ev("far", "2027-07-01", "2027-07-02");
  const longAgo = ev("old", "2027-03-01", "2027-03-02");

  it("honours a valid ?event= even outside the operation window", () => {
    expect(resolveSelectedEvent("old", [running, longAgo], NOW)).toBe(longAgo);
  });

  it("defaults to the running event", () => {
    expect(
      resolveSelectedEvent(undefined, [next, running, lastEnded], NOW),
    ).toBe(running);
  });

  it("then the next upcoming event", () => {
    expect(resolveSelectedEvent(undefined, [later, next, lastEnded], NOW)).toBe(
      next,
    );
  });

  it("then the most recently ended event within the window", () => {
    expect(resolveSelectedEvent(undefined, [olderEnded, lastEnded], NOW)).toBe(
      lastEnded,
    );
  });

  it("falls back to the default for an unknown id", () => {
    expect(resolveSelectedEvent("nope", [running, next], NOW)).toBe(running);
  });

  it("returns null when nothing is in the operation window", () => {
    expect(
      resolveSelectedEvent(undefined, [farFuture, longAgo], NOW),
    ).toBeNull();
    expect(resolveSelectedEvent(undefined, [], NOW)).toBeNull();
  });
});
