import { describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactElement, type ReactNode } from "react";

const getRealSessionTierMock = vi.fn();

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
}));
vi.mock("next/font/google", () => ({
  Geist: () => ({ variable: "geist-sans" }),
  Geist_Mono: () => ({ variable: "geist-mono" }),
}));
vi.mock("@/lib/auth/session", () => ({
  getRealSessionTier: () => getRealSessionTierMock(),
}));
vi.mock("@/components/layout/page-view-beacon", () => ({
  PageViewBeacon: function PageViewBeacon() {
    return null;
  },
}));
vi.mock("@/components/layout/theme-provider", () => ({
  ThemeProvider: () => null,
}));
vi.mock("@/components/layout/app-shell", () => ({ AppShell: () => null }));
vi.mock("@/components/layout/event-test-banner", () => ({
  EventTestBanner: () => null,
}));
vi.mock("@/components/layout/background-pattern", () => ({
  BackgroundPattern: () => null,
}));
vi.mock("@/components/layout/crypto-randomuuid-polyfill", () => ({
  CryptoRandomUuidPolyfill: () => null,
}));
vi.mock("./globals.css", () => ({}));

const { default: RootLayout } = await import("./layout");
const { PageViewBeacon } = await import("@/components/layout/page-view-beacon");

function containsBeacon(node: ReactNode): boolean {
  if (Array.isArray(node)) return node.some(containsBeacon);
  if (!isValidElement(node)) return false;
  const element = node as ReactElement<{ children?: ReactNode }>;
  return (
    element.type === PageViewBeacon || containsBeacon(element.props.children)
  );
}

describe("RootLayout page-view tracking (#653)", () => {
  it.each([
    ["gast", true],
    ["mitglied", true],
    ["admin", false],
  ])("tier %s → Beacon gerendert: %s", async (tier, expected) => {
    getRealSessionTierMock.mockResolvedValue(tier);

    const tree = await RootLayout({ children: null });

    expect(containsBeacon(tree)).toBe(expected);
  });
});
