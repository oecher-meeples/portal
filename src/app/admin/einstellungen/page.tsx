import { requireAdminPermission } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/permissions";
import { getClubBankAccount } from "@/lib/donations/club-bank-account";
import { BankAccountDialog } from "@/components/feature/admin-settings/bank-account-dialog";
import { EINSTELLUNGEN_PERMISSIONS } from "@/lib/utils/nav-config";
import { PageHeading } from "@/components/ui/page-heading";
import { prisma } from "@/lib/utils/prisma";
import { SettingsCard } from "@/components/feature/admin-settings/settings-card";
import { InviteSettingsDialog } from "@/components/feature/admin-settings/invite-settings-dialog";
import { TshirtSizeDialog } from "@/components/feature/admin-settings/tshirt-size-dialog";
import { InstagramSettingsDialog } from "@/components/feature/admin-settings/instagram-settings-dialog";
import { LanguageDialog } from "@/components/feature/admin-settings/language-dialog";
import { ShiftSizeDialog } from "@/components/feature/admin-settings/shift-size-dialog";
import { NewsUpcomingDialog } from "@/components/feature/admin-settings/news-upcoming-dialog";
import { getNewsUpcomingCount } from "@/lib/content/news-settings";
import { getShiftSizeMinutes } from "@/lib/events/shift-size";
import { getDefaultInviteDays } from "@/lib/members/invite-settings";

export default async function AdminSettingsPage() {
  const session = await requireAdminPermission(EINSTELLUNGEN_PERMISSIONS);
  const [canWriteBank, canManageEvents] = await Promise.all([
    hasPermission(session.user.id, "bank:write"),
    hasPermission(session.user.id, "events:manage"),
  ]);

  const [
    connection,
    storageUnitCount,
    defaultInviteDays,
    tshirtSizeCount,
    shiftSizeMinutes,
    languageCount,
    bankAccount,
    newsUpcomingCount,
  ] = await Promise.all([
    prisma.instagramConnection.findFirst(),
    prisma.storageUnit.count(),
    getDefaultInviteDays(),
    prisma.tshirtSize.count(),
    getShiftSizeMinutes(),
    prisma.language.count(),
    canWriteBank ? getClubBankAccount() : null,
    canManageEvents ? getNewsUpcomingCount() : null,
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
        {newsUpcomingCount !== null && (
          <NewsUpcomingDialog count={newsUpcomingCount} />
        )}
        <LanguageDialog count={languageCount} />
        {canWriteBank && <BankAccountDialog account={bankAccount} />}
      </div>
    </div>
  );
}
