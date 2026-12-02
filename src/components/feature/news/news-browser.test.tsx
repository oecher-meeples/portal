import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NewsBrowser } from "@/components/feature/news/news-browser";
import type { ContentItem } from "@/lib/content/content-types";
import { stubIntersectionObserver } from "@/lib/__mocks__/intersection-observer";

// news-browser.tsx importiert die Server Action loadMoreNews (#470), deren
// Modulkette über @/lib/auth/server bis zu @neondatabase/auth/next/server
// reicht — das zieht next/headers, das jsdom nicht kennt (analog #465).
vi.mock("@/lib/auth/server", () => ({ getCurrentUser: vi.fn() }));

// NewsResultsList lädt weitere Einträge per IntersectionObserver
// (use-infinite-scroll.ts) — jsdom kennt die Browser-API nicht.
stubIntersectionObserver();

const ITEMS: ContentItem[] = [];

afterEach(cleanup);

describe("NewsBrowser — Typ-Filter nach vorhandenen Einträgen (#576)", () => {
  it("shows only pills for types with entries, plus 'Alle'", () => {
    render(<NewsBrowser items={ITEMS} availableTypes={["blog", "termin"]} />);

    expect(screen.getByText("Alle")).toBeInTheDocument();
    expect(screen.getByText("Termine")).toBeInTheDocument();
    expect(screen.getByText("Blog")).toBeInTheDocument();
    expect(screen.queryByText("Turniere")).not.toBeInTheDocument();
    expect(screen.queryByText("Umfragen")).not.toBeInTheDocument();
  });

  it("shows the 'Umfragen'-pill when surveys are visible (#424)", () => {
    render(<NewsBrowser items={ITEMS} availableTypes={["umfrage"]} />);

    expect(screen.getByText("Umfragen")).toBeInTheDocument();
  });

  it("hides the whole type bar when only 'Alle' would remain", () => {
    render(<NewsBrowser items={ITEMS} availableTypes={[]} />);

    expect(screen.queryByText("Alle")).not.toBeInTheDocument();
  });
});

describe("NewsBrowser — Zeitraum und Sortierung (#910)", () => {
  const item = (slug: string, date: string): ContentItem => ({
    slug,
    type: "termin",
    title: `Termin ${slug}`,
    excerpt: "",
    body: "",
    date,
  });
  const dated = [
    item("alt", "2020-01-01"),
    item("spaet", "2099-12-31"),
    item("bald", "2099-01-01"),
  ];
  const order = () =>
    screen.getAllByText(/^Termin [a-z]+$/).map((el) => el.textContent);

  it("shows everything newest first by default", () => {
    render(<NewsBrowser items={dated} availableTypes={["termin"]} />);

    expect(order()).toEqual(["Termin spaet", "Termin bald", "Termin alt"]);
  });

  it("filters to upcoming items and shows the nearest first", () => {
    render(<NewsBrowser items={dated} availableTypes={["termin"]} />);

    fireEvent.click(screen.getByRole("button", { name: "Bevorstehend" }));

    expect(order()).toEqual(["Termin bald", "Termin spaet"]);
  });

  it("filters to past items and lets the sort be switched", () => {
    render(<NewsBrowser items={dated} availableTypes={["termin"]} />);

    fireEvent.click(screen.getByRole("button", { name: "Vergangen" }));
    expect(order()).toEqual(["Termin alt"]);

    fireEvent.click(screen.getByRole("button", { name: "Alle Zeiten" }));
    fireEvent.click(screen.getByRole("button", { name: "Nächste zuerst" }));
    expect(order()).toEqual(["Termin alt", "Termin bald", "Termin spaet"]);
  });
});
