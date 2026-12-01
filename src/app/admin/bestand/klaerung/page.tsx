import { requireAdminPermission } from "@/lib/auth/session";
import { listOpenDisputes } from "@/lib/ludothek/holding-disputes-read";
import { listAssignableMembers } from "@/lib/ludothek/anonymous-loans";
import { DisputesView } from "@/components/feature/admin-bestand/disputes-view";

export default async function KlaerungPage() {
  await requireAdminPermission("games:manage");

  const [disputes, members] = await Promise.all([
    listOpenDisputes(),
    listAssignableMembers(),
  ]);

  return <DisputesView disputes={disputes} members={members} />;
}
