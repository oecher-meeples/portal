import { describe, expect, it } from "vitest";
import {
  buildNavEntries,
  findActiveNavHref,
  isNavSubgroupId,
  NAV_SUBGROUPS,
} from "./nav-groups";

describe("buildNavEntries (#802)", () => {
  it("fasst aufeinanderfolgende Einträge einer Gruppe zusammen", () => {
    const entries = buildNavEntries([
      { href: "/a" },
      { href: "/b", subgroup: "verein" as const },
      { href: "/c", subgroup: "verein" as const },
      { href: "/d" },
    ]);

    expect(entries.map((e) => e.kind)).toEqual(["item", "subgroup", "item"]);
    const group = entries[1];
    expect(group.kind === "subgroup" && group.items).toHaveLength(2);
  });
});

describe("findActiveNavHref (#802)", () => {
  const groups = [
    {
      items: [
        { href: "/" },
        { href: "/admin" },
        { href: "/admin/bestand", subgroup: "ludothek" as const },
        { href: "/admin/bestand/ausleihen", subgroup: "ludothek" as const },
      ],
    },
  ];

  it("wählt den spezifischsten Eintrag statt aller Präfix-Treffer", () => {
    expect(findActiveNavHref("/admin/bestand/ausleihen", groups)).toBe(
      "/admin/bestand/ausleihen",
    );
    expect(findActiveNavHref("/admin/bestand/x", groups)).toBe(
      "/admin/bestand",
    );
  });

  it("lässt das Dashboard auf Admin-Seiten ohne eigenen Eintrag aktiv", () => {
    expect(findActiveNavHref("/admin", groups)).toBe("/admin");
    expect(findActiveNavHref("/admin/unbekannt", groups)).toBe("/admin");
  });

  it("zählt die Eltern-Seite der Gruppe mit", () => {
    expect(findActiveNavHref(NAV_SUBGROUPS.ludothek.href, groups)).toBe(
      "/admin/bereich/ludothek",
    );
  });

  it("matcht „/“ nur exakt und liefert sonst null", () => {
    const onlyHome = [{ items: [{ href: "/" }] }];
    expect(findActiveNavHref("/", onlyHome)).toBe("/");
    expect(findActiveNavHref("/ganz/woanders", onlyHome)).toBeNull();
  });
});

describe("isNavSubgroupId", () => {
  it("erkennt nur bekannte Gruppen", () => {
    expect(isNavSubgroupId("events")).toBe(true);
    expect(isNavSubgroupId("toString")).toBe(false);
    expect(isNavSubgroupId("unbekannt")).toBe(false);
  });
});
