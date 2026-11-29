import { describe, expect, it } from "vitest";
import { getVisibleNavGroups } from "./nav-config";

const NO_FLAGS = {
  openHelperRequest: false,
  activeAusleiheShift: false,
  activeMembership: true,
};

describe("Nav-Sichtbarkeit 'Support & Spenden' (#420)", () => {
  it("shows 'Support & Spenden' to a guest — Sperre aus #96 aufgehoben (#267 löst sie)", () => {
    const groups = getVisibleNavGroups("gast", new Set(), false, NO_FLAGS);

    const labels = groups.flatMap((group) => group.items.map((i) => i.label));
    expect(labels).toContain("Support & Spenden");
  });
});

describe("Nav-Sichtbarkeit 'Ausleihe & Rückgabe' (#433)", () => {
  it("hides the entry without an active Leihe-Schicht", () => {
    const groups = getVisibleNavGroups("mitglied", new Set(), false, NO_FLAGS);

    const labels = groups.flatMap((group) => group.items.map((i) => i.label));
    expect(labels).not.toContain("Ausleihe & Rückgabe");
  });

  it("shows the entry with an active Leihe-Schicht", () => {
    const groups = getVisibleNavGroups("mitglied", new Set(), false, {
      ...NO_FLAGS,
      activeAusleiheShift: true,
    });

    const labels = groups.flatMap((group) => group.items.map((i) => i.label));
    expect(labels).toContain("Ausleihe & Rückgabe");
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
