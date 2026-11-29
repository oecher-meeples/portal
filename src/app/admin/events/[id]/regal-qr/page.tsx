import { notFound } from "next/navigation";
import { prisma } from "@/lib/utils/prisma";
import { requireAdminPermission } from "@/lib/auth/session";
import { UnitLabelSheet } from "@/components/feature/admin-einheiten/unit-label-sheet";
import { collectEventLabelUnits } from "@/lib/ludothek/event-label-units";
import { PageHeading } from "@/components/ui/page-heading";

/** Druckansicht „Print shelf QR“ (#758): QR-Codes aller dem Event zugewiesenen Einheiten, A4 groß. */
export default async function EventShelfQrPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminPermission("events:manage");
  const { id } = await params;

  const event = await prisma.event.findUnique({
    where: { id },
    select: { title: true },
  });
  if (!event) notFound();

  const units = await collectEventLabelUnits(id);

  return (
    <div className="flex flex-col gap-4">
      <div className="print:hidden">
        <PageHeading
          eyebrow="Event-Betrieb"
          title={`Regal-QR: ${event.title}`}
          description="QR-Codes der Event-Einheit und aller angehängten Regale und Boxen. Auf die Regale kleben; die ID darunter lässt sich von Hand eingeben."
        />
      </div>
      {units.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Keine Einheiten zugewiesen — das Event hat keine aktive Event-Einheit.
        </p>
      ) : (
        <UnitLabelSheet units={units} layout="large" filterable={false} />
      )}
    </div>
  );
}
