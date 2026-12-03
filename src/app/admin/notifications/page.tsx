import { requireAdminPermission } from "@/lib/auth/session";
import { prisma } from "@/lib/utils/prisma";
import { AUTOMATED_NOTIFICATIONS } from "@/lib/notifications/registry";
import { applyOverride } from "@/lib/notifications/automated-overrides";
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

  const [manualRows, roles, disabledRows, overrideRows, cronRuns] =
    await Promise.all([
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
      prisma.automatedNotificationOverride.findMany(),
      loadRecentCronRuns(),
    ]);
  const overrides = new Map(overrideRows.map((row) => [row.name, row]));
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
    (definition) => {
      const override = overrides.get(definition.name) ?? null;
      const { label, description, messageTemplate } = applyOverride(
        definition,
        override,
      );
      const audienceOverridden = override?.audienceOverridden ?? false;
      const audienceRoleIds = audienceOverridden
        ? (override?.audienceRoleIds ?? [])
        : [];
      return {
        name: definition.name,
        label,
        description,
        message: messageTemplate,
        placeholders: definition.placeholders,
        audienceOverridden,
        audienceRoleIds,
        type: definition.type,
        audienceRoles: audienceOverridden
          ? roles
              .filter((role) => audienceRoleIds.includes(role.id))
              .map((role) => role.name)
          : definition.audiencePermissionKey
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
        isOverridden:
          override !== null &&
          (override.displayName !== null ||
            override.description !== null ||
            override.message !== null ||
            override.audienceOverridden),
      };
    },
  );

  return (
    <AdminNotificationsView manual={manual} automated={automated} roles={roles}>
      <CronRunLogSection groups={cronRuns} />
    </AdminNotificationsView>
  );
}
