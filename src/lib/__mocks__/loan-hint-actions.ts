import { vi } from "vitest";
import type { LoanHint } from "@/lib/ludothek/loan-hint-types";

/** Ein Exemplar, zu dem es nichts zu melden gibt. */
export function loanHint(overrides: Partial<LoanHint> = {}): LoanHint {
  return {
    title: "Catan",
    inventoryNumber: null,
    appRequired: null,
    reports: [],
    ...overrides,
  };
}

/** Ersatz für `lib/ludothek/loan-hint-actions` in Komponententests. */
export const loanHintsAction = vi.fn(async (gameCopyIds: string[]) => ({
  value: gameCopyIds.map(() => loanHint()),
}));
