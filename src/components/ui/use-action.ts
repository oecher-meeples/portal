"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { caughtActionErrorText } from "@/components/ui/stale-deployment";

/** Shape every server action in this project returns on failure. */
export type ActionResult = {
  error?: string;
  success?: true;
  /** Von der Person abgebrochen: kein Fehler, aber auch kein Erfolg. */
  cancelled?: true;
} | void;

/**
 * Runs a server action with the pending/error/refresh bookkeeping that every
 * mutating component needs, so views don't each re-implement it.
 * Fachfrei — knows nothing about what the action does.
 */
export function useAction(options?: {
  /**
   * Call `router.refresh()` after a successful run. Default: false (#525) —
   * a Server Action that calls `revalidatePath` for the path being viewed
   * already re-renders it; refreshing on top would render twice. Set it only
   * where the action revalidates nothing, or not the path this component is
   * shown on.
   */
  refresh?: boolean;
  onSuccess?: () => void;
}) {
  const { refresh = false, onSuccess } = options ?? {};
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<ActionResult>) {
    setError(null);
    setPending(true);
    try {
      const result = await action();
      if (result && "error" in result && result.error) {
        setError(result.error);
        return false;
      }
      if (result && "cancelled" in result && result.cancelled) return false;
      onSuccess?.();
      if (refresh) router.refresh();
      return true;
    } catch (caught) {
      setError(caughtActionErrorText(caught));
      return false;
    } finally {
      setPending(false);
    }
  }

  return { run, pending, error, setError };
}
