-- #777: Zielgruppe manueller Benachrichtigungen über Rollen statt Permission-Key.
ALTER TABLE "system_notifications" ADD COLUMN "audienceRoleIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

UPDATE "system_notifications" sn
SET "audienceRoleIds" = COALESCE(
  (
    SELECT ARRAY_AGG(DISTINCT rp."roleId")
    FROM "role_permissions" rp
    JOIN "permissions" p ON p."id" = rp."permissionId"
    WHERE p."key" = sn."audiencePermissionKey"
  ),
  ARRAY[]::TEXT[]
)
WHERE sn."audiencePermissionKey" IS NOT NULL;

ALTER TABLE "system_notifications" DROP COLUMN "audiencePermissionKey";
