import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const { EventBetriebView } = await import("./event-betrieb-view");

describe("EventBetriebView (#720)", () => {
  it("renders only the permitted tabs", () => {
    render(
      <EventBetriebView tab="info" tabs={["info", "auswertung"]}>
        Inhalt
      </EventBetriebView>,
    );

    expect(screen.queryByRole("tab", { name: "Verleih" })).toBeNull();
    expect(screen.getByRole("tab", { name: "Info" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Auswertung" })).toBeTruthy();
    expect(screen.getByText("Inhalt")).toBeTruthy();
  });
});
