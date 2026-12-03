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

describe("NewsBrowser — Sortierung folgt dem Inhalt (#976)", () => {
  const item = (
    slug: string,
    date: string,
    type: ContentItem["type"] = "termin",
  ): ContentItem => ({
    slug,
    type,
    title: `${type === "termin" ? "Termin" : "Beitrag"} ${slug}`,
    excerpt: "",
    body: "",
    date,
  });
  const dated = [
    item("alt", "2020-01-01"),
    item("spaet", "2099-12-31"),
    item("bald", "2099-01-01"),
    item("mittel", "2099-06-01"),
    item("fern", "2099-12-01"),
    item("neu", "2026-11-01", "blog"),
    item("aelter", "2026-01-01", "blog"),
  ];
  const order = (pattern = /^(Termin|Beitrag) [a-z]+$/) =>
    screen.getAllByText(pattern).map((el) => el.textContent);
  const renderBrowser = () =>
    render(<NewsBrowser items={dated} availableTypes={["termin", "blog"]} />);

  it("has no sort pills and no time pills in the 'Alle' view", () => {
    renderBrowser();

    expect(screen.queryByRole("button", { name: "Neueste zuerst" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Nächste zuerst" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Alle Zeiten" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Bevorstehend" })).toBeNull();
  });

  it("'Alle' shows the next three events first, then posts newest first", () => {
    renderBrowser();

    expect(screen.getByText("Nächste Termine")).toBeInTheDocument();
    expect(screen.getByText("Neueste Beiträge")).toBeInTheDocument();
    expect(order()).toEqual([
      "Termin bald",
      "Termin mittel",
      "Termin fern",
      "Beitrag neu",
      "Beitrag aelter",
    ]);
  });

  it("shows as many upcoming events as the setting says (#979)", () => {
    render(
      <NewsBrowser
        items={dated}
        availableTypes={["termin", "blog"]}
        upcomingCount={2}
      />,
    );

    expect(order(/^Termin [a-z]+$/)).toEqual(["Termin bald", "Termin mittel"]);
  });

  it("'Alle Termine' switches to the upcoming event view, nearest first, grouped by month", () => {
    renderBrowser();

    fireEvent.click(screen.getByRole("button", { name: "Alle Termine" }));

    expect(order()).toEqual([
      "Termin bald",
      "Termin mittel",
      "Termin fern",
      "Termin spaet",
    ]);
    expect(screen.getByText("Januar 2099")).toBeInTheDocument();
    expect(screen.getByText("Dezember 2099")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Bevorstehend" })).toBeVisible();
  });

  it("shows past events with the most recent first", () => {
    renderBrowser();

    fireEvent.click(screen.getByRole("button", { name: "Termine" }));
    fireEvent.click(screen.getByRole("button", { name: "Vergangen" }));

    expect(order()).toEqual(["Termin alt"]);
  });

  it("never lists a Termin post under Beiträge, only as an event (#983)", () => {
    renderBrowser();

    // „Termin alt“ ist vergangen: nicht in „Nächste Termine“ und nicht unter
    // „Neueste Beiträge“ der Ansicht „Alle“.
    expect(screen.queryByText("Termin alt")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Blog" }));
    expect(screen.queryByText(/^Termin /)).not.toBeInTheDocument();
  });

  it("shows blog posts newest first without a time selection", () => {
    renderBrowser();

    fireEvent.click(screen.getByRole("button", { name: "Blog" }));

    expect(order()).toEqual(["Beitrag neu", "Beitrag aelter"]);
    expect(screen.queryByRole("button", { name: "Bevorstehend" })).toBeNull();
  });
});
