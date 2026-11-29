import { requireAdminPermission } from "@/lib/auth/session";
import { prisma } from "@/lib/utils/prisma";
import { AUTOMATED_NOTIFICATIONS } from "@/lib/notifications/registry";
import { DB_TO_TYPE, DB_TO_CLOSEABLE } from "@/lib/notifications/queries";
import { CronRunLogSection } from "@/components/feature/admin-notifications/cron-run-log-section";
import { loadRecentCronRuns } from "@/lib/utils/cron-run-log";
import {
  AdminNotificationsView,
  type AutomatedNotificationRow,
  type ManualNotificationRow,
} from "@/components/feature/admin-notifications/admin-notifications-view";

export default async function AdminNotificationsPage() {
  await requireAdminPermission("notifications:manage");

  const [manualRows, roles, disabledRows, cronRuns] = await Promise.all([
    prisma.systemNotification.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.role.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        name: true,
        permissions: { select: { permission: { select: { key: true } } } },
      },
    }),
    prisma.automatedNotificationDisable.findMany({ select: { name: true } }),
    loadRecentCronRuns(),
  ]);
  const disabledNames = new Set(disabledRows.map((row) => row.name));

  const manual: ManualNotificationRow[] = manualRows.map((row) => ({
    id: row.id,
    name: row.name,
    type: DB_TO_TYPE[row.type],
    audienceRoles: roles
      .filter((role) => row.audienceRoleIds.includes(role.id))
      .map((role) => role.name),
    closeable: DB_TO_CLOSEABLE[row.closeable],
    message: row.message,
    isActive: row.isActive,
  }));

  const automated: AutomatedNotificationRow[] = AUTOMATED_NOTIFICATIONS.map(
    (definition) => ({
      name: definition.name,
      type: definition.type,
      audienceRoles: definition.audiencePermissionKey
        ? roles
            .filter((role) =>
              role.permissions.some(
                (entry) =>
                  entry.permission.key === definition.audiencePermissionKey,
              ),
            )
            .map((role) => role.name)
        : [],
      closeable: definition.closeable,
      isDisabled: disabledNames.has(definition.name),
    }),
  );

  return (
    <AdminNotificationsView manual={manual} automated={automated} roles={roles}>
      <CronRunLogSection groups={cronRuns} />
    </AdminNotificationsView>
  );
}
