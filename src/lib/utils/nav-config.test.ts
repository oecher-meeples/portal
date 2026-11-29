import { describe, expect, it } from "vitest";
import { getVisibleNavGroups } from "./nav-config";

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
