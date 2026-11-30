import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CreatableMultiSelect } from "./creatable-multi-select";

afterEach(cleanup);

describe("CreatableMultiSelect", () => {
  it("adds a free-text entry as a selected value", async () => {
    const onValueChange = vi.fn();
    render(
      <CreatableMultiSelect
        options={["Deutsch"]}
        value={["Deutsch"]}
        onValueChange={onValueChange}
        addPlaceholder="Weitere Sprache"
        addLabel="Hinzufügen"
      />,
    );

    await userEvent.type(screen.getByLabelText("Weitere Sprache"), "Latein");
    await userEvent.click(screen.getByRole("button", { name: "Hinzufügen" }));

    expect(onValueChange).toHaveBeenCalledWith(["Deutsch", "Latein"]);
  });

  it("maps a differently-cased entry onto the existing option", async () => {
    const onValueChange = vi.fn();
    render(
      <CreatableMultiSelect
        options={["Deutsch"]}
        value={[]}
        onValueChange={onValueChange}
        addPlaceholder="Weitere Sprache"
      />,
    );

    await userEvent.type(
      screen.getByLabelText("Weitere Sprache"),
      "deutsch{Enter}",
    );

    expect(onValueChange).toHaveBeenCalledWith(["Deutsch"]);
  });

  it("disables the add button while the draft is empty", () => {
    render(
      <CreatableMultiSelect options={[]} value={[]} onValueChange={vi.fn()} />,
    );

    expect(screen.getByRole("button", { name: "Hinzufügen" })).toBeDisabled();
  });
});
