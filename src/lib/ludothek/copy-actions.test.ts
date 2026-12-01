import { describe, expect, it } from "vitest";
import {
  availableCopyActions,
  isCopyActionAvailable,
  type CopyActionSubject,
} from "./copy-actions";

const MEMBER = { canManageGames: false };
const MANAGER = { canManageGames: true };

describe("availableCopyActions (#548)", () => {
  it("offers Ausleihen and Umlagern for a free copy, nothing person-bound", () => {
    expect(availableCopyActions({ zustand: "frei" }, MEMBER)).toEqual([
      "borrow",
      "relocate",
    ]);
  });

  it("treats a not-yet-sorted copy like a free one", () => {
    expect(availableCopyActions({ zustand: "nicht-erfasst" }, MEMBER)).toEqual([
      "borrow",
      "relocate",
    ]);
  });

  it("offers only Weitergeben to the member holding the confirmed copy", () => {
    expect(
      availableCopyActions(
        { zustand: "ausgeliehen-verfuegbar", isMine: true },
        MEMBER,
      ),
    ).toEqual(["give"]);
  });

  it("hides Weitergeben from a member who doesn't hold the copy", () => {
    expect(
      availableCopyActions(
        { zustand: "ausgeliehen-nicht-verfuegbar", isMine: false },
        MEMBER,
      ),
    ).toEqual(["receive"]);
  });

  it("lets games:manage pass on any lent copy and adds the admin actions", () => {
    expect(
      availableCopyActions(
        { zustand: "ausgeliehen-verfuegbar", isMine: false },
        MANAGER,
      ),
    ).toEqual([
      "give",
      "receive",
      "completeness-check",
      "condition",
      "deinventorise",
    ]);
  });

  it("allows relocating but not borrowing a copy in maintenance", () => {
    expect(availableCopyActions({ zustand: "wartung" }, MEMBER)).toEqual([
      "relocate",
    ]);
  });

  it("offers nothing for a private-collection title", () => {
    expect(availableCopyActions({ zustand: "privat" }, MANAGER)).toEqual([]);
  });

  it("restricts to the given action subset, keeping its order", () => {
    expect(
      availableCopyActions({ zustand: "frei" }, MANAGER, [
        "condition",
        "borrow",
        "give",
      ]),
    ).toEqual(["condition", "borrow"]);
  });
});

describe("isCopyActionAvailable", () => {
  it("keeps the previous unrestricted Weitergeben when isMine is unknown", () => {
    const copy: CopyActionSubject = { zustand: "ausgeliehen-verfuegbar" };
    expect(isCopyActionAvailable("give", copy, MEMBER)).toBe(true);
  });
});

describe("Erhalten und Ausleihen an eigenen Exemplaren (#852)", () => {
  const MINE = { zustand: "ausgeliehen-verfuegbar", isMine: true } as const;

  it("offers Erhalten on my unconfirmed entry to overwrite it", () => {
    expect(
      availableCopyActions({ ...MINE, isUnconfirmed: true }, MEMBER),
    ).toContain("receive");
  });

  it("offers Ausleihen on my confirmed pass-only copy", () => {
    expect(availableCopyActions({ ...MINE, isPassOnly: true }, MEMBER)).toEqual(
      ["borrow", "give"],
    );
  });

  it.each([
    ["is already my loan", MINE],
    [
      "is still unconfirmed",
      { ...MINE, isPassOnly: true, isUnconfirmed: true },
    ],
    ["belongs to someone else", { ...MINE, isMine: false, isPassOnly: true }],
  ])("offers no Ausleihen when the copy %s", (_name, subject) => {
    expect(isCopyActionAvailable("borrow", subject, MEMBER)).toBe(false);
  });
});
