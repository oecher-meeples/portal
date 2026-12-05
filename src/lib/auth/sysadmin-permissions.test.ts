import { describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";
import {
  PERMISSIONS,
  SYSADMIN_PERMISSION_KEYS,
} from "@/lib/auth/permission-keys";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { syncSystemAdminPermissions } = await import("./sysadmin-permissions");

describe("SYSADMIN_PERMISSION_KEYS (#1066)", () => {
  it("lacks exactly the bank rights", () => {
    const missing = PERMISSIONS.map((p) => p.key).filter(
      (key) => !SYSADMIN_PERMISSION_KEYS.includes(key),
    );

    expect(missing).toEqual(["bank:read", "bank:write"]);
  });
});

describe("syncSystemAdminPermissions", () => {
  it("assigns every non-bank right and revokes the bank rights", async () => {
    prismaMock.role.findUnique.mockResolvedValue({ id: "role-admin" } as never);
    prismaMock.permission.findMany.mockResolvedValue([
      { id: "perm-1" },
    ] as never);

    await syncSystemAdminPermissions();

    expect(prismaMock.permission.findMany).toHaveBeenCalledWith({
      where: { key: { in: [...SYSADMIN_PERMISSION_KEYS] } },
      select: { id: true },
    });
    expect(prismaMock.rolePermission.createMany).toHaveBeenCalledWith({
      data: [{ roleId: "role-admin", permissionId: "perm-1" }],
      skipDuplicates: true,
    });
    expect(prismaMock.rolePermission.deleteMany).toHaveBeenCalledWith({
      where: {
        roleId: "role-admin",
        permission: { key: { in: ["bank:read", "bank:write"] } },
      },
    });
  });

  it("does nothing without a sysadmin role", async () => {
    prismaMock.role.findUnique.mockResolvedValue(null);

    await syncSystemAdminPermissions();

    expect(prismaMock.rolePermission.createMany).not.toHaveBeenCalled();
    expect(prismaMock.rolePermission.deleteMany).not.toHaveBeenCalled();
  });
});
