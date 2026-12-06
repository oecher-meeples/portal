import { vi } from "vitest";
import { loanHint } from "@/lib/__mocks__/loan-hint-actions";

/** Ersatz für `lib/events/event-return-actions` in Komponententests. */
export const eventReturnStateAction = vi.fn(async () => ({
  value: { hint: loanHint(), reissuable: true },
}));
export const finishEventReturnAction = vi.fn(async () => {});
export const confirmReturnedCopyAction = vi.fn(async () => ({
  success: true as const,
}));
export const reportReturnedCopyDefectAction = vi.fn(
  async (): Promise<{ error?: string }> => ({}),
);
