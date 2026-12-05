import { loadUnitOverview } from "@/lib/ludothek/unit-overview";
import { loadEventMoveTargets } from "@/lib/ludothek/unit-tree-move";
import { hasPermission } from "@/lib/auth/permissions";
import { requireMember } from "@/lib/auth/session";
import {
  parseShortId,
  unitCodeFromShortId,
  unitKindFromShortId,
} from "@/lib/short-id/short-id";
import { firstString } from "@/lib/utils/search-params";
import type { ScannedUnitPrefill } from "@/components/feature/admin-einheiten/create-storage-unit-dialog";
import { AdminEinheitenView } from "@/components/feature/admin-einheiten/admin-einheiten-view";

/** `?neu=box-0001` (#549): Ziel des Short-ID-Routers für ein gescanntes,
 * noch unbekanntes Einheiten-Etikett — nur für Admins wirksam, und nur,
 * solange der Code tatsächlich noch frei ist. */
function scannedUnitPrefill(
  neu: string | undefined,
  existingCodes: Set<string>,
): ScannedUnitPrefill | undefined {
  const shortId = parseShortId(neu ?? "");
  if (shortId?.kind !== "box" && shortId?.kind !== "shelf") return undefined;
  const code = unitCodeFromShortId(shortId);
  if (existingCodes.has(code)) return undefined;
  return { kind: unitKindFromShortId(shortId) as "BOX" | "SHELF", code };
}

export default async function AdminEinheitenPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // #522: offen für jedes aktive Mitglied (Self-Claim einer Einheit),
  // Verwaltung nur mit games:manage — requireMember setzt den
  // Mitgliedsstatus durch, den der frühere Eigen-Guard ausließ.
  const { user, meeple: currentMeeple } = await requireMember();
  const isAdmin = await hasPermission(user.id, "games:manage");

  const { rows, games, resignedHolders, keeperOptions, moveOptions } =
    await loadUnitOverview();

  return (
    <AdminEinheitenView
      units={rows}
      games={games}
      menuContext={{
        eventTargets: await loadEventMoveTargets(),
        moveOptions,
        keeperOptions,
        selfMeepleId: currentMeeple.id,
      }}
      resignedHolders={resignedHolders}
      isAdmin={isAdmin}
      scannedUnit={
        isAdmin
          ? scannedUnitPrefill(
              firstString((await searchParams).neu),
              new Set(rows.map((unit) => unit.code)),
            )
          : undefined
      }
    />
  );
}
