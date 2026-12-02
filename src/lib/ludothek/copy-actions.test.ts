import { describe, expect, it } from "vitest";
import {
  COPY_ACTION_DESCRIPTIONS,
  COPY_ACTION_LABELS,
  availableCopyActions,
  isCopyActionAvailable,
  type CopyActionContext,
  type CopyActionSubject,
} from "./copy-actions";

const MEMBER = { canBorrow: true, canManageGames: false };
const MANAGER = { canBorrow: true, canManageGames: true };
const NO_BORROW = { canBorrow: false, canManageGames: false };

const subject = (
  overrides: Partial<CopyActionSubject> = {},
): CopyActionSubject => ({
  zustand: "frei",
  isMine: false,
  isUnconfirmed: false,
  isPassOnly: false,
  needsCheck: false,
  ...overrides,
});

const LENT = { zustand: "ausgeliehen-verfuegbar" } as const;
const MINE = { ...LENT, isMine: true } as const;

const actions = (
  overrides: Partial<CopyActionSubject>,
  context: CopyActionContext = MEMBER,
) => availableCopyActions(subject(overrides), context);

/** Die Rechte-Matrix aus #849: Recht × Zustand × Halter. */
describe("availableCopyActions — Rechte-Matrix (#849)", () => {
  it.each([
    ["free copy, member", {}, MEMBER, ["borrow", "relocate", "check-request"]],
    [
      "free copy, games:manage",
      {},
      MANAGER,
      [
        "borrow",
        "lend-member",
        "relocate",
        "check-request",
        "condition",
        "deinventorise",
      ],
    ],
    [
      "my confirmed loan",
      MINE,
      MEMBER,
      ["give", "give-external", "store", "check-request"],
    ],
    [
      "lent to someone else, member",
      LENT,
      MEMBER,
      ["receive", "store", "check-request"],
    ],
    [
      "lent to someone else, games:manage",
      LENT,
      MANAGER,
      [
        "receive",
        "give",
        "give-external",
        "store",
        "check-request",
        "condition",
        "deinventorise",
      ],
    ],
    [
      "maintenance",
      { zustand: "wartung" },
      MEMBER,
      ["relocate", "check-request"],
    ],
    ["without ludothek:borrow", LENT, NO_BORROW, []],
    ["private collection", { zustand: "privat" }, MANAGER, []],
  ] as const)("%s", (_name, overrides, context, expected) => {
    expect(actions(overrides, context)).toEqual(expected);
  });
});

describe("Prüfung: ein Button, zwei Zustände (#850)", () => {
  it.each([
    [false, "check-request", "check-record"],
    [true, "check-record", "check-request"],
  ] as const)("needsCheck=%s offers only %s", (needsCheck, shown, hidden) => {
    expect(actions({ needsCheck })).toContain(shown);
    expect(actions({ needsCheck })).not.toContain(hidden);
  });
});

describe("Erhalten und Ausleihen an eigenen Exemplaren (#852)", () => {
  it("offers Erhalten on my unconfirmed entry to overwrite it", () => {
    expect(actions({ ...MINE, isUnconfirmed: true })).toContain("receive");
  });

  it("offers Ausleihen on my confirmed pass-only copy", () => {
    expect(actions({ ...MINE, isPassOnly: true })).toContain("borrow");
  });

  it.each([
    ["is already my loan", MINE],
    [
      "is still unconfirmed",
      { ...MINE, isPassOnly: true, isUnconfirmed: true },
    ],
    ["belongs to someone else", { ...LENT, isPassOnly: true }],
  ])("offers no Ausleihen when the copy %s", (_name, overrides) => {
    expect(isCopyActionAvailable("borrow", subject(overrides), MEMBER)).toBe(
      false,
    );
  });
});

describe("availableCopyActions", () => {
  it("restricts to the given action subset, keeping its order", () => {
    expect(
      availableCopyActions(subject(), MANAGER, ["condition", "borrow", "give"]),
    ).toEqual(["condition", "borrow"]);
  });

  it("describes every action", () => {
    expect(Object.keys(COPY_ACTION_DESCRIPTIONS)).toEqual(
      Object.keys(COPY_ACTION_LABELS),
    );
  });
});

describe("Notfall-Löschung „Exemplar löschen“ (#796)", () => {
  const ADMIN: CopyActionContext = { ...MANAGER, canAdmin: true };

  it("needs games:manage and admin:access", () => {
    expect(actions({}, ADMIN)).toContain("delete");
    expect(actions({}, MANAGER)).not.toContain("delete");
    expect(actions({}, MEMBER)).not.toContain("delete");
    expect(actions({}, { ...MEMBER, canAdmin: true })).not.toContain("delete");
  });

  it("is offered for a lent copy too, and never for private collection entries", () => {
    expect(actions(LENT, ADMIN)).toContain("delete");
    expect(actions({ zustand: "privat" }, ADMIN)).toEqual([]);
  });
});
