import {
  BANK_PERMISSION_KEYS,
  PERMISSIONS,
  SYSADMIN_PERMISSION_KEYS,
  SYSADMIN_ROLE_NAME,
} from "@/lib/auth/permission-keys";
import { prisma } from "@/lib/utils/prisma";

/**
 * Gleicht den Systemadmin bei jedem Containerstart mit dem Katalog ab
 * (#1066): fehlende Keys werden angelegt und vergeben, Bankrechte entzogen.
 * Der Seed läuft in Produktion nur bei leerer Datenbank, ein neues Recht
 * fehlte dem Admin sonst unbemerkt. Läuft aus `prisma/seed.ts`.
 */
export async function syncSystemAdminPermissions() {
  const role = await prisma.role.findUnique({
    where: { name: SYSADMIN_ROLE_NAME },
    select: { id: true },
  });
  if (!role) return;

  await prisma.permission.createMany({
    data: PERMISSIONS.map(({ key, description }) => ({ key, description })),
    skipDuplicates: true,
  });
  const permissions = await prisma.permission.findMany({
    where: { key: { in: [...SYSADMIN_PERMISSION_KEYS] } },
    select: { id: true },
  });
  await prisma.rolePermission.createMany({
    data: permissions.map(({ id }) => ({ roleId: role.id, permissionId: id })),
    skipDuplicates: true,
  });
  await prisma.rolePermission.deleteMany({
    where: {
      roleId: role.id,
      permission: { key: { in: [...BANK_PERMISSION_KEYS] } },
    },
  });
}
