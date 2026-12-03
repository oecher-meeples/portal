import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { DatePicker } from "./date-picker";

afterEach(cleanup);

const FIELD_LABEL = "Datum";

function open(value: string, props: { openAt?: "Year" | "Date" } = {}) {
  const onChange = vi.fn();
  render(
    <DatePicker
      id="date"
      label={FIELD_LABEL}
      value={value}
      onChange={onChange}
      openAt={props.openAt ?? "Date"}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: FIELD_LABEL }));
  return onChange;
}

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}

describe("DatePicker", () => {
  it("wechselt beim Zurückblättern im Januar in den Dezember des Vorjahres", () => {
    const onChange = open("2026-01-15");

    click("Einen Monat zurück");
    click("3");

    expect(onChange).toHaveBeenCalledWith("2025-12-03");
  });

  it("wechselt beim Vorblättern im Dezember in den Januar des Folgejahres", () => {
    const onChange = open("2026-12-15");

    click("Einen Monat vor");
    click("3");

    expect(onChange).toHaveBeenCalledWith("2027-01-03");
  });

  it("führt von der Jahres- über die Monats- zur Tagesauswahl", () => {
    const onChange = open("2026-06-10", { openAt: "Year" });

    click("25 Jahre zurück");
    click("2001");
    click("Mär");
    click("5");

    expect(onChange).toHaveBeenCalledWith("2001-03-05");
  });

  it("blättert in der Monatsansicht jahresweise", () => {
    const onChange = open("2026-06-10");

    click("Juni");
    click("Ein Jahr vor");
    click("Feb");
    click("1");

    expect(onChange).toHaveBeenCalledWith("2027-02-01");
  });

  it("markiert den ausgewählten Tag und nennt ihn darunter", () => {
    open("2026-06-10");

    expect(screen.getByRole("button", { name: "10" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText(/^Ausgewählt:/)).toBeInTheDocument();
  });
});
