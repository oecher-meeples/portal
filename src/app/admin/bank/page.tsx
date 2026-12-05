import { PendingChangeKind } from "@prisma/client";
import { prisma } from "@/lib/utils/prisma";
import {
  decryptSecret,
  ibanFirst2,
  ibanLast4,
  maskIban,
} from "@/lib/utils/crypto";
import { requireAdminPermission } from "@/lib/auth/session";
import { listBankPermissionGrants } from "@/lib/auth/bank-permission-log";
import { AdminBankView } from "@/components/feature/admin-bank/admin-bank-view";
import { formatDateTime } from "@/lib/utils/format";
import { listOpenPendingChanges } from "@/lib/members/pending-changes";
import { memberDisplayName } from "@/lib/members/member-display-name";

export default async function AdminBankPage() {
  await requireAdminPermission("bank:read");

  const [members, logs, pendingChanges, grants] = await Promise.all([
    // `revealIban` looks a Member up by its linked Meeple (#328), so this
    // overview is scoped to members with a portal account for now — a Member
    // without one can't exist yet outside this package's data migration.
    prisma.member.findMany({
      where: { meepleId: { not: null }, meeple: { anonymizedAt: null } },
      orderBy: { memberNumber: "asc" },
      select: {
        meepleId: true,
        memberNumber: true,
        firstName: true,
        lastName: true,
        email: true,
        accountHolder: true,
        ibanFirst2: true,
        ibanLast4: true,
        ibanEncrypted: true,
        meeple: { select: { displayName: true } },
      },
    }),
    prisma.bankDataAccessLog.findMany({
      orderBy: { at: "desc" },
      take: 25,
      include: {
        accessedBy: { select: { displayName: true } },
        subject: { select: { displayName: true } },
      },
    }),
    listOpenPendingChanges(),
    listBankPermissionGrants(),
  ]);

  return (
    <AdminBankView
      rows={members.map((member) => ({
        id: member.meepleId!,
        memberNumber: member.memberNumber,
        displayName: memberDisplayName(member),
        accountHolder: member.accountHolder,
        maskedIban: maskIban(member.ibanFirst2, member.ibanLast4),
        hasIban: member.ibanEncrypted !== null,
      }))}
      logs={logs.map((log) => ({
        id: log.id,
        at: formatDateTime(log.at),
        kind: log.kind,
        accessedBy: log.accessedBy.displayName,
        subject: log.subject?.displayName ?? null,
      }))}
      grants={grants.map((grant) => ({
        id: grant.id,
        at: formatDateTime(grant.at),
        permissions: grant.permissionKeys.join(", "),
        grantedBy: grant.grantedByName,
        roleName: grant.roleName,
        target: grant.targetName,
      }))}
      pendingIbanChanges={pendingChanges
        .filter((change) => change.kind === PendingChangeKind.IBAN)
        .map((change) => {
          // #357: newValue ist seit der Antragstellung verschlüsselt.
          const decrypted = decryptSecret(change.newValue);
          return {
            id: change.id,
            memberDisplayName: memberDisplayName(change.member),
            memberNumber: change.member.memberNumber,
            memberSlug: change.member.slug,
            displayValue: maskIban(ibanFirst2(decrypted), ibanLast4(decrypted)),
            requestedAt: change.requestedAt.toISOString(),
            confirmed: true,
          };
        })}
    />
  );
}
