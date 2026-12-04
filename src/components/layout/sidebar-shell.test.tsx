import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SidebarShell } from "@/components/layout/sidebar-shell";

const navigation = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  navigation.pathname = "/";
});

const FLAGS = {
  openHelperRequest: false,
  activeMembership: true,
};

// #471: main muss dieselbe Breite bekommen, die die Sidebar bei aktivem Pin
// tatsächlich einnimmt (Attached- statt Overlay-Zustand auf md/lg) — ein
// zweiter, unabhängiger useLocalStorageState-Aufruf würde nicht mitziehen.
describe("SidebarShell — Pin verschiebt main-Margin synchron (#471)", () => {
  it("keeps main at ml-16 while unpinned", () => {
    render(
      <SidebarShell
        tier="mitglied"
        realTier="mitglied"
        permissions={[]}
        flags={FLAGS}
        notifications={[]}
      >
        <p>Inhalt</p>
      </SidebarShell>,
    );

    const main = screen.getByText("Inhalt").closest("main");
    expect(main).toHaveClass("md:ml-16");
    expect(main).not.toHaveClass("md:ml-64");
  });

  it("switches main to ml-64 once the sidebar is pinned", () => {
    render(
      <SidebarShell
        tier="mitglied"
        realTier="mitglied"
        permissions={[]}
        flags={FLAGS}
        notifications={[]}
      >
        <p>Inhalt</p>
      </SidebarShell>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Anheften" }));

    const main = screen.getByText("Inhalt").closest("main");
    expect(main).toHaveClass("md:ml-64");
    expect(main).not.toHaveClass("md:ml-16");
  });
});

describe("SidebarShell — Position der Versionszeile (#1022)", () => {
  function renderOn(pathname: string) {
    navigation.pathname = pathname;
    render(
      <SidebarShell
        tier="mitglied"
        realTier="mitglied"
        permissions={[]}
        flags={FLAGS}
        notifications={[]}
        version={{
          name: "v1.0.0",
          shortCommit: "abc1234",
          commitUrl: "https://example.test/commit/abc1234",
        }}
      >
        <p>Inhalt</p>
      </SidebarShell>,
    );
    return screen.getByRole("link", { name: "abc1234" }).closest("p");
  }

  it("pins it bottom right outside the login page", () => {
    const line = renderOn("/");
    expect(line).toHaveClass("mt-auto", "text-right");
    expect(line?.nextElementSibling).toBeNull();
  });

  it("keeps it centered above the scroll buffer on the login page", () => {
    const line = renderOn("/login");
    expect(line).toHaveClass("mt-8", "text-center");
    expect(line?.nextElementSibling).toHaveClass("h-[20vh]");
  });
});
