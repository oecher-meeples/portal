-- #778: inhaltliche Überschreibung automatisierter Notifications
CREATE TABLE "automated_notification_overrides" (
    "name" TEXT NOT NULL,
    "displayName" TEXT,
    "description" TEXT,
    "message" TEXT,
    "audienceOverridden" BOOLEAN NOT NULL DEFAULT false,
    "audienceRoleIds" TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "automated_notification_overrides_pkey" PRIMARY KEY ("name")
);
