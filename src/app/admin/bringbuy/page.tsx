import { requireAdmin } from "@/lib/auth/session";
import { prisma } from "@/lib/utils/prisma";
import {
  findUpcomingEvents,
  resolveSelectedEventId,
} from "@/lib/events/upcoming";
import { computeFleaMarketStats } from "@/lib/bringbuy/stats";
import { listReservedFleaMarketCarts } from "@/lib/bringbuy/queries";
import {
  AdminBringBuyView,
  type CashierEventOption,
  type CashierItem,
} from "@/components/feature/admin-bringbuy/admin-bringbuy-view";

export default async function AdminBringBuyPage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string }>;
}) {
  await requireAdmin();
  const { event: requestedEventId } = await searchParams;

  const events = await findUpcomingEvents();
  const selectedEventId = resolveSelectedEventId(events, requestedEventId);

  if (!selectedEventId) {
    return (
      <AdminBringBuyView
        events={[]}
        selectedEventId=""
        stats={{ listed: 0, soldToday: 0, revenue: 0, reserved: 0 }}
        items={[]}
        reservedCarts={[]}
      />
    );
  }

  const [items, reservedCarts] = await Promise.all([
    prisma.fleaMarketItem.findMany({
      where: { eventId: selectedEventId },
      orderBy: { createdAt: "asc" },
      include: {
        seller: { select: { displayName: true } },
        externalSeller: { select: { name: true } },
      },
    }),
    listReservedFleaMarketCarts(selectedEventId),
  ]);

  const stats = computeFleaMarketStats(
    selectedEventId,
    items.map((item) => ({
      eventId: item.eventId,
      priceEuros: item.priceEuros,
      status: item.status,
      updatedAt: item.updatedAt,
    })),
  );

  const eventOptions: CashierEventOption[] = events.map((event) => ({
    id: event.id,
    title: event.title,
  }));

  const cashierItems: CashierItem[] = items.map((item) => ({
    id: item.id,
    code: item.code,
    title: item.title,
    sellerName:
      item.seller?.displayName ?? item.externalSeller?.name ?? "Unbekannt",
    priceEuros: item.priceEuros,
    status: item.status,
    cartId: item.cartId,
  }));

  return (
    <AdminBringBuyView
      events={eventOptions}
      selectedEventId={selectedEventId}
      stats={stats}
      items={cashierItems}
      reservedCarts={reservedCarts.map((cart) => ({
        id: cart.id,
        name: cart.name,
        itemIds: cart.itemIds,
        totalEuros: cart.totalEuros,
      }))}
    />
  );
}
