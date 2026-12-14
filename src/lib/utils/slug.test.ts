import { describe, expect, it, vi } from "vitest";
import { slugify, uniqueSlug } from "@/lib/utils/slug";

describe("slugify", () => {
  it("lowercases and hyphenates spaces", () => {
    expect(slugify("Arche Nova")).toBe("arche-nova");
  });

  it("transliterates German umlauts and sharp s", () => {
    expect(slugify("Käsekästchen")).toBe("kaesekaestchen");
    expect(slugify("Über die Straße")).toBe("ueber-die-strasse");
  });

  it("drops other diacritics but keeps the letter", () => {
    expect(slugify("Orléans Çà Łódź")).toBe("orleans-ca-lodz");
  });

  it("strips punctuation and special characters", () => {
    expect(slugify("Codenames: Duet!")).toBe("codenames-duet");
  });

  it("collapses repeated whitespace and hyphens into one", () => {
    expect(slugify("Ticket   to -- Ride")).toBe("ticket-to-ride");
  });

  it("trims leading and trailing whitespace before slugging", () => {
    expect(slugify("  Azul  ")).toBe("azul");
  });

  it("falls back instead of returning an empty slug", () => {
    for (const input of ["", "???", "!!!", "上海", " - "]) {
      expect(slugify(input)).toBe("spiel");
    }
    expect(slugify("???", "event")).toBe("event");
  });

  it("keeps digits", () => {
    expect(slugify("7 Wonders Duel 2")).toBe("7-wonders-duel-2");
  });
});

describe("uniqueSlug", () => {
  it("returns the plain slug when it is not taken", async () => {
    const isTaken = vi.fn().mockResolvedValue(false);

    expect(await uniqueSlug("Arche Nova", isTaken)).toBe("arche-nova");
    expect(isTaken).toHaveBeenCalledTimes(1);
  });

  it("numbers the fallback like any other slug", async () => {
    const taken = new Set(["spiel"]);

    expect(await uniqueSlug("???", async (slug) => taken.has(slug))).toBe(
      "spiel-2",
    );
  });

  it("appends -2 on the first collision", async () => {
    const isTaken = vi
      .fn()
      .mockResolvedValueOnce(true)
      .mockResolvedValue(false);

    expect(await uniqueSlug("Arche Nova", isTaken)).toBe("arche-nova-2");
  });

  it("keeps incrementing the suffix through multiple collisions", async () => {
    const isTaken = vi
      .fn()
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(true)
      .mockResolvedValue(false);

    expect(await uniqueSlug("Arche Nova", isTaken)).toBe("arche-nova-4");
  });

  it("checks each candidate slug in order, base first", async () => {
    const isTaken = vi
      .fn()
      .mockResolvedValueOnce(true)
      .mockResolvedValue(false);

    await uniqueSlug("Arche Nova", isTaken);

    expect(isTaken).toHaveBeenNthCalledWith(1, "arche-nova");
    expect(isTaken).toHaveBeenNthCalledWith(2, "arche-nova-2");
  });
});
