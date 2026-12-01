import { describe, expect, it } from "vitest";
import { PendingChangeKind } from "@prisma/client";
import { buildActionCards } from "./action-cards";

const NOW = new Date("2026-12-01");
const none = { count: 0, since: null };
const base = {
  pendingChanges: [],
  canReadBank: true,
  canManageMembers: true,
  canManageGames: true,
  openChecks: 0,
  unconfirmed: none,
  anonymous: none,
  openDisputes: 0,
};

describe("buildActionCards (#858)", () => {
  it("has no cards with nothing open, but names what was checked", () => {
    const { actionCards, coveredAreas } = buildActionCards(base, NOW);

    expect(actionCards).toEqual([]);
    expect(coveredAreas).toHaveLength(6);
  });

  it("names only areas the session may see", () => {
    const { coveredAreas } = buildActionCards(
      {
        ...base,
        canReadBank: false,
        canManageMembers: false,
        canManageGames: false,
      },
      NOW,
    );

    expect(coveredAreas).toEqual(["Prüfungen offen"]);
  });

  it("turns a card critical as soon as one entry is overdue", () => {
    const { actionCards } = buildActionCards(
      {
        ...base,
        pendingChanges: [
          { kind: PendingChangeKind.IBAN, requestedAt: new Date("2026-11-30") },
          { kind: PendingChangeKind.IBAN, requestedAt: new Date("2026-11-01") },
        ],
        openDisputes: 1,
      },
      NOW,
    );

    expect(actionCards.map((card) => [card.key, card.urgency])).toEqual([
      ["disputes", "danger"],
      ["iban", "danger"],
    ]);
  });
});
