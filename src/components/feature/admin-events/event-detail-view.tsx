import { ShiftPlanHelpDialog } from "@/components/feature/admin-events/shift-plan-help-dialog";
import { HelperPhasePill } from "@/components/entities/helper-phase-pill";
import { ShiftPlanExportDialog } from "@/components/feature/admin-events/shift-plan-export-dialog";
import { GuestImportDialog } from "@/components/feature/admin-events/guest-import-dialog";
import { cardVariants } from "@/components/ui/card";
import { cn } from "@/lib/utils/cn";
import type { EventVisibility, HelperPhase } from "@prisma/client";
import { PageHeading } from "@/components/ui/page-heading";
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { EventStammdaten } from "@/components/feature/admin-events/event-stammdaten";
import type { HelperRoleOption } from "@/components/feature/admin-events/shift-dialog";
import {
  ShiftTableSection,
  type ShiftRow,
} from "@/components/feature/admin-events/shift-table-section";
import {
  EventDayTimeForm,
  type EditableEventDay,
} from "@/components/feature/admin-events/event-day-time-form";
import { ShiftPlanEditor } from "@/components/feature/admin-events/shift-plan-editor";
import type { PlanShift, PlanBooking } from "@/lib/events/shift-plan-types";
import type { PoolMeeple } from "@/components/feature/admin-events/helper-pool-bar";
import { HelperOverviewSection } from "@/components/feature/admin-events/helper-overview-section";
import type { LinkableMeeple } from "@/lib/events/guest-link-match";
import type {
  HelperLoad,
  HelperOverviewGroup,
} from "@/lib/events/helper-overview";
import { GamesSection } from "@/components/feature/admin-events/games-section";
import type { EventUnitTree } from "@/lib/ludothek/event-unit-tree";
import { EventTestSwitch } from "@/components/feature/admin-events/event-test-switch";
import { PageContainer } from "@/components/ui/page-container";

export type { ShiftRow };

export function EventDetailView({
  eventId,
  eventTitle,
  eventStartsAt,
  eventEndsAt,
  eventLocation,
  eventHelperPhase,
  eventVisibility,
  eventHasClubGames,
  gamesTree,
  gamesCleanupBlockedReason,
  days,
  shifts,
  helperRoles,
  helperOverview,
  helperLoad,
  linkableMeeples,
  pool,
  bookingsByDay,
  shiftSizeMinutes,
  eventTest,
}: {
  eventId: string;
  eventTitle: string;
  eventStartsAt: string;
  eventEndsAt: string | null;
  eventLocation: string | null;
  eventHelperPhase: HelperPhase;
  eventVisibility: EventVisibility;
  eventHasClubGames: boolean;
  gamesTree: EventUnitTree | null;
  gamesCleanupBlockedReason: string | null;
  days: EditableEventDay[];
  shifts: ShiftRow[];
  helperRoles: HelperRoleOption[];
  helperOverview: HelperOverviewGroup[];
  helperLoad: HelperLoad;
  linkableMeeples: LinkableMeeple[];
  pool: Record<string, PoolMeeple[]>;
  bookingsByDay: Record<string, PlanBooking[]>;
  shiftSizeMinutes: number;
  eventTest: { active: boolean; blockedBy: string | null };
}) {
  const planShifts: PlanShift[] = shifts.map((shift) => ({
    id: shift.id,
    dayId: shift.dayId,
    roleId: shift.roleId,
    roleName: shift.roleName,
    capacity: shift.capacity,
    targetValue: shift.capacity === 0 ? shift.storedCapacity : undefined,
    targetStartsAt: shift.targetStartsAt,
    targetEndsAt: shift.targetEndsAt,
  }));
  return (
    <PageContainer className="gap-6">
      <PageHeading
        eyebrow="Event-Betrieb"
        title={eventTitle}
        description="Schichten mit Zeitfenster, Kapazität und Füllstand."
        action={
          <EventTestSwitch
            eventId={eventId}
            active={eventTest.active}
            blockedBy={eventTest.blockedBy}
          />
        }
      />

      {/* #459: `multiple` fehlte — ohne dieses Prop fällt base-ui nach der
          ersten Interaktion (z. B. Öffnungszeit speichern → revalidatePath)
          auf Einzelauswahl zurück, obwohl `defaultValue` initial mehrere
          Werte zeigt. */}
      <Accordion
        multiple
        defaultValue={["stammdaten", "schichten", "schichtplan", "spiele"]}
        className="flex flex-col gap-3"
      >
        <AccordionItem
          value="stammdaten"
          className={cn(cardVariants({ size: "flush" }), "px-4")}
        >
          <AccordionTrigger className="font-serif text-lg font-bold hover:no-underline">
            Stammdaten
          </AccordionTrigger>
          <AccordionPanel>
            <EventStammdaten
              event={{
                id: eventId,
                title: eventTitle,
                startsAt: eventStartsAt,
                endsAt: eventEndsAt,
                location: eventLocation,
                helperPhase: eventHelperPhase,
                visibility: eventVisibility,
                hasClubGames: eventHasClubGames,
              }}
              days={days}
            />
          </AccordionPanel>
        </AccordionItem>

        <AccordionItem
          value="schichten"
          className={cn(cardVariants({ size: "flush" }), "px-4")}
        >
          <AccordionTrigger className="font-serif text-lg font-bold hover:no-underline">
            <span className="flex flex-wrap items-center gap-3">
              Schichten
              <HelperPhasePill phase={eventHelperPhase} />
            </span>
          </AccordionTrigger>
          <AccordionPanel>
            <ShiftTableSection
              eventId={eventId}
              helperPhase={eventHelperPhase}
              days={days}
              shifts={shifts}
              helperRoles={helperRoles}
              shiftSizeMinutes={shiftSizeMinutes}
            />
          </AccordionPanel>
        </AccordionItem>

        <AccordionItem
          value="helfer"
          className={cn(cardVariants({ size: "flush" }), "px-4")}
        >
          <AccordionTrigger className="font-serif text-lg font-bold hover:no-underline">
            Helfer
          </AccordionTrigger>
          <AccordionPanel>
            <div className="mb-3">
              <GuestImportDialog
                eventId={eventId}
                days={days}
                helperRoles={helperRoles}
              />
            </div>
            <HelperOverviewSection
              eventId={eventId}
              groups={helperOverview}
              linkableMeeples={linkableMeeples}
            />
          </AccordionPanel>
        </AccordionItem>

        <AccordionItem
          value="schichtplan"
          className={cn(cardVariants({ size: "flush" }), "px-4")}
        >
          <AccordionTrigger className="font-serif text-lg font-bold hover:no-underline">
            Schichtplan
          </AccordionTrigger>
          {/* overflow-visible statt des Standard-overflow-hidden: sonst
              stickt der Tag-Tabs-Header (siehe ShiftPlanEditor) nicht relativ
              zur Seite, weil das Panel selbst zum nächsten Scroll-Container
              würde — kleine Unschönheit beim Ein-/Ausklappen zugunsten des
              funktionierenden Sticky-Headers. */}
          <AccordionPanel className="overflow-visible">
            <div className="mb-3 flex items-center justify-end gap-2">
              <ShiftPlanExportDialog
                eventId={eventId}
                days={days.map((day) => ({
                  id: day.id,
                  date: day.date,
                  hasShifts: shifts.some((shift) => shift.dayId === day.id),
                }))}
              />
              <ShiftPlanHelpDialog />
            </div>
            <ShiftPlanEditor
              eventId={eventId}
              days={days}
              shifts={planShifts}
              helperRoles={helperRoles}
              pool={pool}
              bookings={bookingsByDay}
              shiftSizeMinutes={shiftSizeMinutes}
              helperLoad={helperLoad}
            />
          </AccordionPanel>
        </AccordionItem>

        {eventHasClubGames && (
          <AccordionItem
            value="spiele"
            className={cn(cardVariants({ size: "flush" }), "px-4")}
          >
            <AccordionTrigger className="font-serif text-lg font-bold hover:no-underline">
              Spiele
            </AccordionTrigger>
            <AccordionPanel>
              <GamesSection
                eventId={eventId}
                tree={gamesTree}
                cleanupBlockedReason={gamesCleanupBlockedReason}
              />
            </AccordionPanel>
          </AccordionItem>
        )}
      </Accordion>
    </PageContainer>
  );
}
