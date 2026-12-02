import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IdCombobox } from "./id-combobox";

afterEach(() => {
  cleanup();
});

const OPTIONS = [
  { id: "m-1", label: "Max Demo" },
  { id: "m-2", label: "Maria Demo" },
  { id: "m-3", label: "Uwe Beispiel" },
];

describe("IdCombobox", () => {
  it("takes the first match on Enter (#573)", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <IdCombobox
        options={OPTIONS}
        value={null}
        onValueChange={onValueChange}
      />,
    );

    await user.type(screen.getByRole("combobox"), "Mar{Enter}");

    expect(onValueChange).toHaveBeenCalledWith("m-2");
  });
});

describe("IdCombobox — Render-Slot und gleiche Labels (#878)", () => {
  it("renders the custom row but keeps the label as the search text", async () => {
    const user = userEvent.setup();
    render(
      <IdCombobox
        options={OPTIONS}
        value={null}
        onValueChange={vi.fn()}
        renderOption={(option) => (
          <span>
            {option.label} <em>Zusatz {option.id}</em>
          </span>
        )}
      />,
    );

    await user.type(screen.getByRole("combobox"), "Uwe");

    expect(await screen.findByText("Zusatz m-3")).toBeInTheDocument();
    expect(screen.queryByText("Zusatz m-1")).not.toBeInTheDocument();
  });

  it("resolves the id of the clicked option when two labels are equal", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <IdCombobox
        options={[
          { id: "a", label: "Max Demo" },
          { id: "b", label: "Max Demo" },
        ]}
        value={null}
        onValueChange={onValueChange}
        renderOption={(option) => <span>{`Zeile ${option.id}`}</span>}
      />,
    );

    await user.type(screen.getByRole("combobox"), "Max");
    await user.click(await screen.findByText("Zeile b"));

    expect(onValueChange).toHaveBeenCalledWith("b");
  });
});
