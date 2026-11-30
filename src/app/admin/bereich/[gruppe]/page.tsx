import { notFound } from "next/navigation";
import { requireAdminPermission } from "@/lib/auth/session";
import { getUserPermissionKeys } from "@/lib/auth/permissions";
import {
  adminSubgroupPermissions,
  getAdminSubgroupItems,
} from "@/lib/utils/nav-config";
import { isNavSubgroupId, NAV_SUBGROUPS } from "@/lib/utils/nav-groups";
import { AdminBereichView } from "@/components/feature/admin-bereich/admin-bereich-view";

/** Eltern-Seite einer Themengruppe des Admin-Menüs (#802): Kacheln der
 * Unterseiten, die der Betrachter sehen darf. */
export default async function AdminBereichPage({
  params,
}: {
  params: Promise<{ gruppe: string }>;
}) {
  const { gruppe } = await params;
  if (!isNavSubgroupId(gruppe)) notFound();

  const session = await requireAdminPermission(
    adminSubgroupPermissions(gruppe),
  );
  const permissions = await getUserPermissionKeys(session.user.id);

  return (
    <AdminBereichView
      subgroup={NAV_SUBGROUPS[gruppe]}
      items={getAdminSubgroupItems(gruppe, new Set(permissions))}
    />
  );
}
