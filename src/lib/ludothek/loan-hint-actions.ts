"use server";

import { requireActionPermission } from "@/lib/auth/action-guards";
import { toResult } from "@/lib/utils/action-result";
import { loadLoanHints } from "@/lib/ludothek/loan-hints";

/** Hinweise vor dem Ausleihen und Ausgeben und im Prüfbogen (#1075). */
export async function loanHintsAction(gameCopyIds: string[]) {
  await requireActionPermission("ludothek:borrow");
  return toResult(() => loadLoanHints(gameCopyIds));
}
