import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemberCombobox } from "@/components/entities/member-combobox";
import { memberSearchLabel } from "@/lib/members/member-option";

afterEach(cleanup);

const OPTIONS = [
  {
    id: "m-1",
    displayName: "Erika Musterfrau",
    nickname: "Würfelkönigin",
    hasAccount: true,
  },
  {
    id: "m-2",
    displayName: "Max Mustermann",
    nickname: null,
    hasAccount: false,
  },
];

describe("memberSearchLabel (#878)", () => {
  it("joins the real name with a differing nickname only", () => {
    expect(memberSearchLabel(OPTIONS[0])).toBe(
      "Erika Musterfrau (Würfelkönigin)",
    );
    expect(memberSearchLabel(OPTIONS[1])).toBe("Max Mustermann");
  });
});

describe("MemberCombobox (#878)", () => {
  it("shows both names and the portal-access pill; plain members stay plain", async () => {
    const user = userEvent.setup();
    render(
      <MemberCombobox options={OPTIONS} value={null} onValueChange={vi.fn()} />,
    );

    await user.click(screen.getByRole("combobox"));

    expect(await screen.findByText("Erika Musterfrau")).toBeInTheDocument();
    expect(screen.getByText("Würfelkönigin")).toBeInTheDocument();
    expect(screen.getAllByText("Mit Portalzugang")).toHaveLength(1);
    expect(screen.getByText("Max Mustermann")).toBeInTheDocument();
  });

  it("finds a member by first name, last name or nickname", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <MemberCombobox
        options={OPTIONS}
        value={null}
        onValueChange={onValueChange}
      />,
    );

    await user.type(screen.getByRole("combobox"), "Würfel{Enter}");

    expect(onValueChange).toHaveBeenCalledWith("m-1");
  });
});
