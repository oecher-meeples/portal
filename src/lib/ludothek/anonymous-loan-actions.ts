"use server";

import { revalidatePath } from "next/cache";
import { findActionActor } from "@/lib/auth/action-guards";
import { toResult } from "@/lib/utils/action-result";
import { assignAnonymousHoldings } from "@/lib/ludothek/anonymous-loans";

/** „Zuweisen" auf `/admin/bestand/ausleihen` (#854, nur `games:manage`). */
export async function assignAnonymousLoans(
  holdingIds: string[],
  memberId: string,
) {
  if (!(await findActionActor("games:manage"))) {
    return { error: "Keine Berechtigung." };
  }

  const result = await toResult(() =>
    assignAnonymousHoldings({ holdingIds, memberId }),
  );
  if ("success" in result) {
    revalidatePath("/admin");
    revalidatePath("/admin/bestand/ausleihen");
    revalidatePath("/ludothek");
  }
  return result;
}
