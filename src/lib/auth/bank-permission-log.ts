import { isBankPermissionKey } from "@/lib/auth/permission-keys";
import { prisma } from "@/lib/utils/prisma";

/** Wer ein Bankrecht vergeben hat. Der Name bleibt als Klartext erhalten,
 * wenn das Konto später entfällt (wie `GameDeletionLog`). */
export type BankGrantActor = { id: string; displayName: string };

/**
 * Baut den Protokolleintrag (#1066) für eine Rollenzuweisung (`target`) bzw.
 * die Aufnahme in eine Rolle (ohne `target`) — `null`, wenn kein Bankrecht
 * dabei ist. Der Aufrufer schreibt ihn in derselben Transaktion wie die
 * Vergabe.
 */
export function bankPermissionGrantEntry({
  actor,
  roleName,
  permissionKeys,
  target,
}: {
  /** `null`: Vergabe durch das System (Cron). */
  actor: BankGrantActor | null;
  roleName: string;
  permissionKeys: readonly string[];
  target?: { id: string; displayName: string };
}) {
  const bankKeys = permissionKeys.filter(isBankPermissionKey);
  if (bankKeys.length === 0) return null;

  return {
    grantedByMeepleId: actor?.id ?? null,
    grantedByName: actor?.displayName ?? "System",
    targetMeepleId: target?.id ?? null,
    targetName: target?.displayName ?? null,
    roleName,
    permissionKeys: bankKeys,
  };
}

/** Die letzten Vergaben für das Protokoll auf `/admin/bank`. */
export function listBankPermissionGrants(take = 25) {
  return prisma.bankPermissionGrantLog.findMany({
    orderBy: { at: "desc" },
    take,
  });
}
