"use client";

import { useState } from "react";
import { cardVariants } from "@/components/ui/card";
import { useAction } from "@/components/ui/use-action";
import { PageHeading } from "@/components/ui/page-heading";
import { StatusPill } from "@/components/ui/status-pill";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  confirmOwnShiftBooking,
  declineOwnShiftBooking,
} from "@/components/feature/helfer/actions";
import {
  markAttending,
  markNotAttending,
} from "@/components/feature/helfer/attendance-actions";
import {
  HelperAvailabilityForm,
  type EventDayOption,
  type HelperRoleOption,
  type OwnAvailability,
} from "@/components/feature/helfer/helper-availability-form";
import {
  HelperGuideDownloads,
  type HelperGuideLink,
} from "@/components/feature/helfer/helper-guide-downloads";
import { FilterResetRow } from "@/components/ui/filter-reset-row";
import { HelferCalendar } from "@/components/feature/helfer/helfer-calendar";
import { PageContainer } from "@/components/ui/page-container";
import {
  collectHelperDayKeys,
  filterEventsByDay,
} from "@/lib/events/helfer-days";
import {
  formatDate,
  formatDateMedium,
  formatWeekdayDateTimeRange,
} from "@/lib/utils/format";

export type HelferShiftRow = {
  /** Shift-Id, für Bestätigen/Ablehnen — nicht eindeutig pro Zeile, da ein
   * Meeple mehrfach in derselben Schicht eingetragen sein kann. */
  id: string;
  /** Eigene Buchungs-Id, als React-Key. */
  bookingId: string;
  eventTitle: string;
  roleName: string;
  startsAt: string;
  endsAt: string;
  confirmedAt: string | null;
};

export type HelferEventGroup = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string | null;
  location: string | null;
  days: EventDayOption[];
  isAttendingAsExplainer: boolean;
  /** `event:explainer` (dauerhaft oder Helferrolle) und Event läuft — nur dann darf man sich anmelden (#740). */
  canMarkAttendance: boolean;
  /** #338: das An-/Abmelde-Banner ist sonst schon Tage vor Eventbeginn
   * sichtbar, sobald der Helferplan-Akkordeon-Eintrag existiert. */
  isCurrentlyRunning: boolean;
};

export function HelferView({
  events,
  dayRolesByDayId,
  ownAvailabilityByDayId,
  assignedShifts,
  guides,
  isExplainer,
}: {
  events: HelferEventGroup[];
  dayRolesByDayId: Record<string, HelperRoleOption[]>;
  ownAvailabilityByDayId: Record<string, OwnAvailability>;
  assignedShifts: HelferShiftRow[];
  guides: HelperGuideLink[];
  isExplainer: boolean;
}) {
  const { run, pending: isPending, error } = useAction();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const visibleEvents = filterEventsByDay(events, selectedDate);

  return (
    <PageContainer className="gap-6">
      <PageHeading
        eyebrow="Event-Betrieb"
        title="Helferplan"
        description="Melde deine Verfügbarkeit und bestätige zugewiesene Schichten."
      />

      <HelperGuideDownloads guides={guides} />

      {events.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Aktuell ist kein Event geplant.
        </p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <div className="min-w-0 lg:order-1">
            {selectedDate && (
              <div className="mb-3">
                <FilterResetRow
                  value={formatDate(selectedDate)}
                  onReset={() => setSelectedDate(null)}
                />
              </div>
            )}
            <Accordion defaultValue={[events[0].id]}>
              {visibleEvents.map((event) => (
                <AccordionItem
                  key={event.id}
                  value={event.id}
                  className={cardVariants({ size: "flush" })}
                >
                  <AccordionTrigger className="hover:bg-muted/50 rounded-none px-4 py-3 hover:no-underline">
                    <span className="flex flex-wrap items-baseline gap-2 text-left">
                      <span className="font-serif text-base font-bold">
                        {event.title}
                      </span>
                      <span className="text-muted-foreground text-xs">
                        {event.endsAt
                          ? formatWeekdayDateTimeRange(
                              event.startsAt,
                              event.endsAt,
                            )
                          : formatDateMedium(event.startsAt)}
                        {event.location ? ` · ${event.location}` : ""}
                      </span>
                    </span>
                  </AccordionTrigger>
                  <AccordionPanel>
                    <div className="flex flex-col px-4">
                      {event.days.map((day) => (
                        <HelperAvailabilityForm
                          key={day.id}
                          day={day}
                          dayRoles={dayRolesByDayId[day.id] ?? []}
                          own={ownAvailabilityByDayId[day.id] ?? null}
                        />
                      ))}

                      {isExplainer &&
                        event.isCurrentlyRunning &&
                        (event.canMarkAttendance ||
                          event.isAttendingAsExplainer) && (
                          <div className="bg-primary/10 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md p-3 text-sm">
                            <span>
                              {event.isAttendingAsExplainer
                                ? "Du bist zu diesem Event als Erklärbär angemeldet."
                                : "Du kannst dich für dieses Event als Erklärbär anmelden."}
                            </span>
                            <Button
                              size="sm"
                              variant={
                                event.isAttendingAsExplainer
                                  ? "outline"
                                  : "default"
                              }
                              disabled={isPending}
                              onClick={() =>
                                run(() =>
                                  event.isAttendingAsExplainer
                                    ? markNotAttending(event.id)
                                    : markAttending(event.id),
                                )
                              }
                            >
                              {event.isAttendingAsExplainer
                                ? "Abmelden"
                                : "Ich bin da"}
                            </Button>
                          </div>
                        )}
                    </div>
                  </AccordionPanel>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
          <div className="lg:order-2">
            <HelferCalendar
              dayKeys={collectHelperDayKeys(events)}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
            />
          </div>
        </div>
      )}

      {assignedShifts.length > 0 && (
        <div className="flex flex-col gap-3">
          <h2 className="font-serif text-lg font-bold">
            Deine zugewiesenen Schichten
          </h2>
          <div className="overflow-hidden rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Event</TableHead>
                  <TableHead>Typ</TableHead>
                  <TableHead>Zeit</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right"> </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignedShifts.map((shift) => {
                  const confirmed = shift.confirmedAt !== null;
                  return (
                    <TableRow key={shift.bookingId} className="bg-primary/5">
                      <TableCell className="text-muted-foreground">
                        {shift.eventTitle}
                      </TableCell>
                      <TableCell className="font-medium">
                        {shift.roleName}
                      </TableCell>
                      <TableCell className="font-mono text-sm">
                        {formatWeekdayDateTimeRange(
                          shift.startsAt,
                          shift.endsAt,
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusPill
                          label={confirmed ? "bestätigt" : "unbestätigt"}
                          tone={confirmed ? "positive" : "warning"}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {!confirmed && (
                            <Button
                              size="sm"
                              disabled={isPending}
                              onClick={() =>
                                run(() => confirmOwnShiftBooking(shift.id))
                              }
                            >
                              Bestätigen
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isPending}
                            onClick={() =>
                              run(() => declineOwnShiftBooking(shift.id))
                            }
                          >
                            Ablehnen
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {error && <p className="text-destructive text-sm">{error}</p>}
    </PageContainer>
  );
}
