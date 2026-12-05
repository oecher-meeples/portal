"use client";

import { useState } from "react";
import type { ShelfCategory } from "@prisma/client";
import { PageHeading } from "@/components/ui/page-heading";
import { Card, CardTitle } from "@/components/ui/card";
import {
  SHELF_CATEGORY_LABELS,
  SHELF_CATEGORY_VALUES,
} from "@/lib/ludothek/shelf-category";
import { useAction } from "@/components/ui/use-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  retireStorageUnit,
  updateStorageUnit,
} from "@/components/feature/admin-einheiten/actions";
import {
  AssignKeeperDialog,
  type KeeperOption,
} from "@/components/feature/admin-einheiten/assign-keeper-dialog";
import { PageContainer } from "@/components/ui/page-container";
import { NativeSelect } from "@/components/ui/native-select";
import { Field } from "@/components/ui/field";
import { MeepleContact } from "@/components/widgets/contact/meeple-contact";
import { UnitMoveMenu } from "@/components/feature/admin-einheiten/unit-move-menu";
import type { UnitMoveOption } from "@/lib/ludothek/unit-chain";
import type { IdOption } from "@/components/ui/id-combobox";
import type { ProfilePictureVisibility } from "@prisma/client";

export type UnitDetail = {
  id: string;
  code: string;
  kind: "BOX" | "SHELF";
  label: string;
  locationNote: string | null;
  /** Feste Regal-Kategorie (#276), manuell vergeben — `null` bis gesetzt. */
  category: ShelfCategory | null;
  keeperMeepleId: string | null;
  /** Wirksamer Verwahrer — eigener oder aus der Kette geerbter (#1036). */
  keeperName: string | null;
  keeperInheritedFrom: string | null;
  effectiveKeeperMeepleId: string | null;
  /** (#412) Verwahrer-Profilbild — Lagereinheiten-Verwaltung ist member-only,
   * Viewer ist daher immer "meeple". */
  keeperProfilePictureUrl: string | null;
  keeperProfilePictureVisibility: ProfilePictureVisibility;
  retired: boolean;
};

export type UnitContentRow = {
  id: string;
  title: string;
  slug: string;
};

export type UnitMoveRow = {
  id: string;
  startedAt: string;
  endedAt: string | null;
  keeperName: string | null;
  locationNote: string | null;
  recordedByName: string;
};

export function UnitDetailView({
  unit,
  moveOptions,
  eventTargets,
  contents,
  moves,
  isAdmin,
  selfMeepleId,
  keeperOptions,
}: {
  unit: UnitDetail;
  moveOptions: UnitMoveOption[];
  eventTargets: IdOption[];
  contents: UnitContentRow[];
  moves: UnitMoveRow[];
  isAdmin: boolean;
  selfMeepleId: string;
  keeperOptions: KeeperOption[];
}) {
  const [label, setLabel] = useState(unit.label);
  const [locationNote, setLocationNote] = useState(unit.locationNote ?? "");
  const [category, setCategory] = useState<ShelfCategory | "">(
    unit.category ?? "",
  );
  const save = useAction({ refresh: false });
  // retireStorageUnit revalidiert nur die Übersicht, nicht diese Detailseite.
  const retire = useAction({ refresh: true });

  function handleSave() {
    save.run(() =>
      updateStorageUnit(unit.id, {
        label,
        locationNote: locationNote || undefined,
        category: category || null,
      }),
    );
  }

  function handleRetire() {
    retire.run(() => retireStorageUnit(unit.id));
  }

  const error = save.error ?? retire.error;

  return (
    <PageContainer className="gap-6">
      <PageHeading
        eyebrow={unit.kind === "BOX" ? "Karton" : "Regal"}
        title={unit.code}
        description={unit.retired ? "Stillgelegt" : undefined}
        action={
          isAdmin && !unit.retired ? (
            <UnitMoveMenu
              unitId={unit.id}
              units={moveOptions}
              eventTargets={eventTargets}
              gameCount={contents.length}
            />
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="gap-4">
          <Field label="Label" htmlFor="unit-label">
            <Input
              id="unit-label"
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              disabled={unit.retired || !isAdmin}
            />
          </Field>
          <Field label="Ortsangabe" htmlFor="unit-location">
            <Input
              id="unit-location"
              value={locationNote}
              onChange={(event) => setLocationNote(event.target.value)}
              placeholder="z. B. Keller links"
              disabled={unit.retired || !isAdmin}
            />
          </Field>
          <Field label="Regal-Kategorie" htmlFor="unit-category">
            <NativeSelect
              id="unit-category"
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as ShelfCategory | "")
              }
              disabled={unit.retired || !isAdmin}
              size="compact"
            >
              <option value="">Keine</option>
              {SHELF_CATEGORY_VALUES.map((value) => (
                <option key={value} value={value}>
                  {SHELF_CATEGORY_LABELS[value]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <div className="flex items-center justify-between gap-2">
            <p className="text-muted-foreground flex items-center gap-1.5 text-sm">
              Verwahrer:{" "}
              {unit.keeperName ? (
                <MeepleContact
                  name={unit.keeperName}
                  profilePictureUrl={unit.keeperProfilePictureUrl}
                  profilePictureVisibility={unit.keeperProfilePictureVisibility}
                  meepleId={unit.effectiveKeeperMeepleId ?? undefined}
                />
              ) : (
                "keiner"
              )}
              {unit.keeperInheritedFrom && (
                <span>(über {unit.keeperInheritedFrom})</span>
              )}
            </p>
            {!unit.retired && (
              <AssignKeeperDialog
                unitId={unit.id}
                currentKeeperId={unit.keeperMeepleId}
                currentKeeperName={unit.keeperName}
                inheritedFrom={unit.keeperInheritedFrom}
                isAdmin={isAdmin}
                keeperOptions={keeperOptions}
                selfMeepleId={selfMeepleId}
              />
            )}
          </div>
          {error && <p className="text-destructive text-sm">{error}</p>}
          {isAdmin && (
            <div className="flex gap-2">
              <Button
                onClick={handleSave}
                disabled={save.pending || unit.retired}
              >
                {save.pending ? "Speichere…" : "Speichern"}
              </Button>
              {!unit.retired && (
                <Button
                  variant="outline"
                  onClick={handleRetire}
                  disabled={retire.pending}
                >
                  Stilllegen
                </Button>
              )}
            </div>
          )}
        </Card>

        <Card>
          <CardTitle>Inhalt ({contents.length})</CardTitle>
          {contents.length === 0 ? (
            <p className="text-muted-foreground text-sm">Leer.</p>
          ) : (
            <ul className="flex flex-col divide-y text-sm">
              {contents.map((game) => (
                <li key={game.id} className="py-2">
                  {game.title}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Von</TableHead>
              <TableHead>Bis</TableHead>
              <TableHead>Verwahrer</TableHead>
              <TableHead>Ortsangabe</TableHead>
              <TableHead>Erfasst von</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {moves.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="text-muted-foreground text-center"
                >
                  Noch keine Bewegungshistorie.
                </TableCell>
              </TableRow>
            ) : (
              moves.map((move) => (
                <TableRow key={move.id}>
                  <TableCell>{move.startedAt}</TableCell>
                  <TableCell>{move.endedAt ?? "aktuell"}</TableCell>
                  <TableCell>{move.keeperName ?? "—"}</TableCell>
                  <TableCell>{move.locationNote ?? "—"}</TableCell>
                  <TableCell>{move.recordedByName}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </PageContainer>
  );
}
