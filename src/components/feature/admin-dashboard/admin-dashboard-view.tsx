import { Fragment } from "react";
import { Tag, Mail, ClipboardCheck, Landmark } from "lucide-react";
import Link from "next/link";
import { StatusPill } from "@/components/ui/status-pill";
import { EventVisibilityPill } from "@/components/entities/event-visibility-pill";
import type { EventPlanningStatus } from "@/lib/events/planning-status";
import { PageHeading } from "@/components/ui/page-heading";
import { Card, CardTitle } from "@/components/ui/card";
import { StatTile } from "@/components/ui/stat-tile";
import { QuickActionCard } from "@/components/ui/quick-action-card";
import { BlobStorageUsageCard } from "@/components/entities/blob-storage-usage-card";
import { NeonStorageUsageCard } from "@/components/entities/neon-storage-usage-card";
import type { BlobStorageUsage } from "@/lib/admin/blob-storage";
import type { NeonStorageUsage } from "@/lib/admin/neon-storage";
import type { LoginLock } from "@/lib/auth/rate-limit-alerts";
import { storageUrgency, type ActionCard } from "@/lib/admin/action-needed";
import { ActionNeededSection } from "@/components/feature/admin-dashboard/action-needed-section";
import { formatDateTime } from "@/lib/utils/format";
import { PageContainer } from "@/components/ui/page-container";

export type AdminLoginLogEntry = {
  id: string;
  neonAuthUserId: string;
  ipAddress: string | null;
  userAgent: string | null;
  at: Date;
};

const QUICK_ACTIONS = [
  {
    href: "/admin/einheiten/etiketten",
    label: "QR-Etiketten drucken",
    icon: Tag,
  },
  { href: "/admin/mitglieder", label: "Mitglied einladen", icon: Mail },
  { href: "/admin/bestand", label: "Prüfung anfordern", icon: ClipboardCheck },
  { href: "/admin/bank", label: "Beitragseinzug", icon: Landmark },
];

export type AdminDashboardStats = {
  activeMembers: number;
  openLoans: number;
  openInvites: number;
  gamesInStock: number;
  unregisteredGames: number;
  openChecks: number;
  activeEvents: number;
};

export function AdminDashboardView({
  stats,
  eventPlanning,
  actionCards,
  coveredAreas,
  blobStorageUsage,
  neonStorageUsage,
  loginLocks,
  recentAdminLogins,
}: {
  stats: AdminDashboardStats;
  /** Planungsstand der kommenden Events (#681) — `null` ohne `events:manage`,
   * dann wird der Bereich gar nicht erst geladen oder gerendert. */
  eventPlanning: EventPlanningStatus[] | null;
  /** Offene Vorgänge samt Dringlichkeit (#858), je nach Rechten. */
  actionCards: ActionCard[];
  coveredAreas: string[];
  blobStorageUsage: BlobStorageUsage | null;
  neonStorageUsage: NeonStorageUsage | null;
  /** Nur mit `members:manage` gefüllt. */
  loginLocks: LoginLock[];
  /** `null`, wenn der Betrachter kein `admin:access` hat (#231) — die
   * Login-Historie ist sensibel und nicht Teil des sonstigen
   * Admin-Dashboards. */
  recentAdminLogins: AdminLoginLogEntry[] | null;
}) {
  const storageCards = [
    blobStorageUsage && {
      key: "blob",
      urgency: storageUrgency(blobStorageUsage.percent),
      node: <BlobStorageUsageCard usage={blobStorageUsage} />,
    },
    neonStorageUsage && {
      key: "database",
      urgency: storageUrgency(neonStorageUsage.percent),
      node: <NeonStorageUsageCard usage={neonStorageUsage} />,
    },
  ].filter((card) => card !== null);

  return (
    <PageContainer className="gap-6">
      <PageHeading
        eyebrow="Admin-Bereich"
        title="Verwaltung"
        description="Überblick über Bestand, Ausleihen und laufende Vorgänge."
      />

      <ActionNeededSection
        cards={actionCards}
        extras={storageCards.flatMap(({ key, urgency, node }) =>
          urgency ? [{ key, urgency, node }] : [],
        )}
        loginLocks={loginLocks}
        coveredAreas={coveredAreas}
      />

      <div className="flex flex-col gap-3">
        <h2 className="font-serif text-lg font-bold">Info</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatTile
            label="Aktive Mitglieder"
            value={stats.activeMembers}
            href="/admin/mitglieder#mitglieder"
          />
          <StatTile
            label="Offene Ausleihen"
            value={stats.openLoans}
            href="/ludothek?ausgeliehen=1"
          />
          <StatTile
            label="Offene Einladungen"
            value={stats.openInvites}
            href="/admin/mitglieder#einladungen"
          />
          <StatTile
            label="Spiele im Bestand"
            value={stats.gamesInStock}
            href="/admin/bestand"
          />
          <StatTile
            label="Nicht erfasst"
            value={stats.unregisteredGames}
            href="/admin/bestand?filter=nicht-erfasst"
          />
          {!actionCards.some((card) => card.key === "checks") && (
            <StatTile
              label="Prüfungen offen"
              value={stats.openChecks}
              href="/admin/bestand?filter=ungeprueft"
            />
          )}
          <StatTile
            label="Aktive Events"
            value={stats.activeEvents}
            href="/admin/events"
          />
          {/* Speicher-Limits stehen unten; knapp werdende wandern nach oben. */}
          {storageCards.map(
            ({ key, urgency, node }) =>
              !urgency && <Fragment key={key}>{node}</Fragment>,
          )}
        </div>
      </div>

      {eventPlanning && eventPlanning.length > 0 && (
        <div className="flex flex-col gap-3">
          <h2 className="font-serif text-lg font-bold">Events in Planung</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {eventPlanning.map((event) => (
              <EventPlanningCard key={event.id} event={event} />
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3">
        <h2 className="font-serif text-lg font-bold">Schnellaktionen</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {QUICK_ACTIONS.map((action) => (
            <QuickActionCard
              key={action.label}
              href={action.href}
              label={action.label}
              icon={action.icon}
            />
          ))}
        </div>
      </div>

      {recentAdminLogins && recentAdminLogins.length > 0 && (
        <Card>
          <CardTitle>Login-Historie (admin:access)</CardTitle>
          <ul className="text-muted-foreground flex flex-col gap-1 text-sm">
            {recentAdminLogins.map((entry) => (
              <li key={entry.id}>
                {formatDateTime(entry.at)} —{" "}
                {entry.ipAddress ?? "unbekannte IP"}
                {entry.userAgent ? ` — ${entry.userAgent}` : ""}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </PageContainer>
  );
}

/** Planungsstand eines Events (#681): je nach Helfersichtbarkeit Füllstand in
 * Prozent oder Bestätigungsquote. Events ohne Schichten zeigen nur Titel und
 * Sichtbarkeit. */
function EventPlanningCard({ event }: { event: EventPlanningStatus }) {
  const hasShifts = event.shiftCount > 0;
  const confirmationRequested = event.helperPhase === "CONFIRMATION_REQUESTED";
  const allConfirmed = event.confirmedCount === event.bookingCount;

  return (
    <Card className="gap-2">
      <CardTitle>
        <Link href={`/admin/events/${event.id}`} className="hover:underline">
          {event.title}
        </Link>
      </CardTitle>
      <div className="flex flex-wrap items-center gap-2">
        <EventVisibilityPill visibility={event.visibility} prefix="Event-" />
        {hasShifts &&
          (confirmationRequested ? (
            <StatusPill
              label={`Bestätigungen: ${event.confirmedCount}/${event.bookingCount}`}
              tone={allConfirmed ? "positive" : "info"}
            />
          ) : (
            event.coveragePercent !== null && (
              <span className="text-muted-foreground text-sm">
                Planungsphase: {event.coveragePercent} % von {event.shiftCount}
              </span>
            )
          ))}
      </div>
    </Card>
  );
}
