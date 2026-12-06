import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bggOptionValue, EditionSelect } from "./edition-select";
import type { BggVersion } from "@/lib/bgg/client";

vi.mock("@/lib/ludothek/taxonomy/version-actions", () => ({
  getUnsavedBggVersions: vi.fn(),
}));

afterEach(cleanup);

const STORED = [
  {
    id: "v1",
    label: "Amigo · German",
    languages: ["German"],
    publishers: ["Amigo"],
  },
];
const BGG = [
  {
    bggVersionId: 2,
    name: "English edition",
    languages: ["English"],
    publisher: ["Asmodee"],
    yearPublished: 2015,
    productCode: null,
  },
] as unknown as BggVersion[];

function renderSelect(value = "") {
  const onSelect = vi.fn();
  render(
    <EditionSelect
      aria-label="Version"
      value={value}
      options={STORED}
      bggVersions={BGG}
      onSelect={onSelect}
    />,
  );
  return onSelect;
}

const versions = () =>
  Array.from(
    (screen.getByRole("combobox", { name: "Version" }) as HTMLSelectElement)
      .options,
  ).map((option) => option.textContent);

const select = (name: string, value: string) =>
  userEvent.selectOptions(screen.getByRole("combobox", { name }), value);

describe("EditionSelect-Filter (#1060)", () => {
  it("narrows the versions and the other filter", async () => {
    renderSelect();

    await select("Sprache filtern", "English");

    expect(versions()).toEqual([
      "Ohne Version",
      "Asmodee · English (2015)",
      "Neue Version manuell eingeben …",
    ]);
    const publishers = screen.getByRole("combobox", {
      name: "Verlag filtern",
    }) as HTMLSelectElement;
    expect(Array.from(publishers.options, (o) => o.value)).toEqual([
      "",
      "Asmodee",
    ]);
  });

  it("keeps the chosen version visible and resets with ×", async () => {
    renderSelect("v1");

    await select("Sprache filtern", "English");
    expect(versions()).toContain("Amigo · German");

    await userEvent.click(
      screen.getByRole("button", { name: "Sprache filtern zurücksetzen" }),
    );
    expect(versions()).toHaveLength(4);
  });

  it("still reports the right BGG version after filtering", async () => {
    const onSelect = renderSelect();

    await select("Verlag filtern", "Asmodee");
    await select("Version", bggOptionValue(0));

    expect(onSelect).toHaveBeenCalledWith({ kind: "bgg", version: BGG[0] });
  });

  it("shows no filters when there is nothing to choose", () => {
    render(
      <EditionSelect
        aria-label="Version"
        value=""
        options={STORED}
        bggVersions={[]}
        onSelect={vi.fn()}
      />,
    );

    expect(screen.getAllByRole("combobox")).toHaveLength(1);
  });
});
