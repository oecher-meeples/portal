import { requireAdminPermission } from "@/lib/auth/session";
import { EINSTELLUNGEN_PERMISSIONS } from "@/lib/utils/nav-config";
import { PageHeading } from "@/components/ui/page-heading";
import { prisma } from "@/lib/utils/prisma";
import { SettingsCard } from "@/components/feature/admin-settings/settings-card";
import { InviteSettingsDialog } from "@/components/feature/admin-settings/invite-settings-dialog";
import { TshirtSizeDialog } from "@/components/feature/admin-settings/tshirt-size-dialog";
import { InstagramSettingsDialog } from "@/components/feature/admin-settings/instagram-settings-dialog";
import { LanguageDialog } from "@/components/feature/admin-settings/language-dialog";
import { ShiftSizeDialog } from "@/components/feature/admin-settings/shift-size-dialog";
import { getShiftSizeMinutes } from "@/lib/events/shift-size";
import { getDefaultInviteDays } from "@/lib/members/invite-settings";

export default async function AdminSettingsPage() {
  await requireAdminPermission(EINSTELLUNGEN_PERMISSIONS);

  const [
    connection,
    storageUnitCount,
    defaultInviteDays,
    tshirtSizeCount,
    shiftSizeMinutes,
    languageCount,
  ] = await Promise.all([
    prisma.instagramConnection.findFirst(),
    prisma.storageUnit.count(),
    getDefaultInviteDays(),
    prisma.tshirtSize.count(),
    getShiftSizeMinutes(),
    prisma.language.count(),
  ]);

  const modules = [
    {
      title: "Aufbewahrungseinheiten",
      description: "Lagerorte für den Spielebestand verwalten.",
      href: "/admin/einheiten",
      count: storageUnitCount,
    },
    {
      title: "Spiel-Traits",
      description:
        "Anzeige-Texte & Dringlichkeit je BGG-Trait (Legacy, Kampagne, …) pflegen.",
      href: "/admin/spiel-traits",
    },
    {
      title: "Mitwirkende",
      description:
        "Verlage, Autoren und Illustratoren pflegen, umbenennen und zusammenführen.",
      href: "/admin/mitwirkende",
    },
    {
      title: "Mechaniken & Kategorien",
      description:
        "Deutsche Anzeigenamen der BGG-Mechaniken und -Kategorien pflegen.",
      href: "/admin/tags",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHeading eyebrow="Administration" title="Einstellungen" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((module) => (
          <SettingsCard key={module.href} {...module} />
        ))}
        <InstagramSettingsDialog
          connected={!!connection}
          expiresAt={connection?.expiresAt.toISOString() ?? null}
        />
        <InviteSettingsDialog defaultDays={defaultInviteDays} />
        <TshirtSizeDialog count={tshirtSizeCount} />
        <ShiftSizeDialog minutes={shiftSizeMinutes} />
        <LanguageDialog count={languageCount} />
      </div>
    </div>
  );
}
