import { describe, expect, it } from "vitest";
import {
  adminSubgroupPermissions,
  getAdminSubgroupItems,
  getVisibleNavGroups,
} from "./nav-config";
import { buildNavEntries } from "./nav-groups";

const NO_FLAGS = {
  openHelperRequest: false,
  activeMembership: true,
};

describe("Nav-Sichtbarkeit 'Support & Spenden' (#420)", () => {
  it("shows 'Support & Spenden' to a guest — Sperre aus #96 aufgehoben (#267 löst sie)", () => {
    const groups = getVisibleNavGroups("gast", new Set(), false, NO_FLAGS);

    const labels = groups.flatMap((group) => group.items.map((i) => i.label));
    expect(labels).toContain("Support & Spenden");
  });
});

describe("Nav: /ausleihe entfernt (#745)", () => {
  it("has no entry for the old Ausleihe & Rückgabe page", () => {
    const groups = getVisibleNavGroups("admin", new Set(), false, NO_FLAGS);

    const items = groups.flatMap((group) => group.items);
    expect(items.map((i) => i.label)).not.toContain("Ausleihe & Rückgabe");
    expect(items.map((i) => i.href)).not.toContain("/ausleihe");
  });
});

describe("Nav-Sichtbarkeit Scanner (#537)", () => {
  const hrefsFor = (activeMembership: boolean) =>
    getVisibleNavGroups("mitglied", new Set(), false, {
      ...NO_FLAGS,
      activeMembership,
    }).flatMap((group) => group.items.map((i) => i.href));

  it("shows the scanner to an active member", () => {
    expect(hrefsFor(true)).toContain("/scan");
  });

  it("hides the scanner from an ausgetreten member (Vier-Augen-Prinzip)", () => {
    expect(hrefsFor(false)).not.toContain("/scan");
  });
});

describe("Nav: Themengruppen in Administration (#802)", () => {
  const adminItems = (permissions: string[]) =>
    getVisibleNavGroups("admin", new Set(permissions), false, NO_FLAGS).find(
      (group) => group.title === "Administration",
    )?.items ?? [];
  const entriesFor = (permissions: string[]) =>
    buildNavEntries(adminItems(permissions)).map((entry) =>
      entry.kind === "item"
        ? entry.item.label
        : `${entry.subgroup.label}: ${entry.items.map((i) => i.label).join(", ")}`,
    );

  it("ordnet Dashboard, vier Gruppen und Einstellungen (zuletzt)", () => {
    expect(entriesFor(["admin:access"])).toEqual([
      "Admin-Dashboard",
      "Inhalte: News & Blog, Benachrichtigungen",
      "Verein: Mitglieder & Einladungen, Beitragseinzug",
      "Ludothek: Bestand & Inventur, Aufbewahrungseinheiten, Ausleihen, Unbestätigt, Korrekturen",
      "Events: Events & Schichten, Bring & Buy Kasse",
      "Einstellungen",
    ]);
  });

  it("zeigt dem Spielewart nur die Gruppe Ludothek (plus Einstellungen, die games:manage freischaltet)", () => {
    expect(entriesFor(["games:manage"])).toEqual([
      "Admin-Dashboard",
      "Ludothek: Bestand & Inventur, Aufbewahrungseinheiten, Ausleihen, Unbestätigt, Korrekturen",
      "Einstellungen",
    ]);
  });

  it("lässt Gruppen ohne sichtbare Kinder komplett weg (Kassenwart)", () => {
    expect(entriesFor(["bank:read"])).toEqual([
      "Admin-Dashboard",
      "Verein: Beitragseinzug",
    ]);
  });

  it("führt „Unbestätigt“ als eigenen Punkt der Ludothek-Gruppe (#877)", () => {
    const item = adminItems(["games:manage"]).find(
      (entry) => entry.href === "/admin/bestand/unbestaetigt",
    );

    expect(item).toMatchObject({
      label: "Unbestätigt",
      subgroup: "ludothek",
      permission: "games:manage",
    });
  });

  it("führt Seitenaufrufe nicht mehr als Menüeintrag", () => {
    expect(adminItems(["admin:access"]).map((i) => i.href)).not.toContain(
      "/admin/analytics",
    );
  });

  it("leitet Eltern-Seiten-Berechtigungen aus den Kindern ab", () => {
    expect(adminSubgroupPermissions("ludothek")).toEqual(["games:manage"]);
    expect(adminSubgroupPermissions("inhalte")).toEqual(
      expect.arrayContaining([
        "posts:public",
        "posts:internal",
        "notifications:manage",
      ]),
    );
  });

  it("liefert je Gruppe nur die erlaubten Kacheln", () => {
    const items = getAdminSubgroupItems("verein", new Set(["bank:read"]));
    expect(items.map((i) => i.label)).toEqual(["Beitragseinzug"]);
  });
});

describe("Nav-Sichtbarkeit 'Event-Betrieb' (#720)", () => {
  const labelsFor = (permissions: string[]) =>
    getVisibleNavGroups("mitglied", new Set(permissions), false, NO_FLAGS)
      .flatMap((group) => group.items)
      .map((item) => item.label);

  it("is hidden without event permissions", () => {
    expect(labelsFor([])).not.toContain("Event-Betrieb");
  });

  it.each(["event:games", "event:stats"])("is shown with %s", (permission) => {
    expect(labelsFor([permission])).toContain("Event-Betrieb");
  });
});
