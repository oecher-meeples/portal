import { FleaMarketItemStatus } from "@prisma/client";
import { prisma } from "../src/lib/utils/prisma";
import { demoDate } from "./seed-data/demo-time";
import type { DemoContext } from "./seed-demo-context";

const EVENT_ID = "demo-event-laufend";
/** Self-Service-Link der externen Verkäuferin:
 * `/bringbuy/verkaeufer/demo-verkaeufer-token`. */
const SELLER_TOKEN = "demo-verkaeufer-token";

async function seedCart(id: string, name: string) {
  await prisma.fleaMarketCart.upsert({
    where: { id },
    update: {},
    create: { id, eventId: EVENT_ID, name },
  });
}

function cartFor(status: FleaMarketItemStatus) {
  if (status === FleaMarketItemStatus.RESERVED) return "demo-korb-offen";
  if (status === FleaMarketItemStatus.SOLD) return "demo-korb-bezahlt";
  return null;
}

/** Je Status ein Artikel, abwechselnd von Mitglied und externer Verkäuferin,
 * dazu ein offener und ein abgeschlossener Warenkorb. */
export async function seedDemoBringBuy(context: DemoContext) {
  const seller = await prisma.fleaMarketExternalSeller.upsert({
    where: { token: SELLER_TOKEN },
    update: {},
    create: {
      eventId: EVENT_ID,
      name: "Erika Extern",
      handle: "erika",
      email: "erika.extern@example.org",
      token: SELLER_TOKEN,
    },
  });
  await seedCart("demo-korb-offen", "Offener Warenkorb");
  await seedCart("demo-korb-bezahlt", "Abgeschlossener Warenkorb");

  const statuses = Object.values(FleaMarketItemStatus);
  for (const [index, status] of statuses.entries()) {
    const code = `DEMO-BB-${index + 1}`;
    const pending = status === FleaMarketItemStatus.PENDING;
    const data = {
      status,
      approvedAt: pending ? null : demoDate(-1),
      approvedByMeepleId: pending ? null : context.meeple("kassenwart"),
      cartId: cartFor(status),
    };
    await prisma.fleaMarketItem.upsert({
      where: { code },
      update: data,
      create: {
        code,
        eventId: EVENT_ID,
        title: `Demo-Flohmarktartikel ${index + 1}`,
        language: "Deutsch",
        description: "Gut erhalten, vollständig.",
        priceEuros: 5 + index,
        ...(index % 2 === 0
          ? { sellerMeepleId: context.meeple("lea") }
          : { externalSellerId: seller.id }),
        ...data,
      },
    });
  }
  console.log(`${statuses.length} Bring-&-Buy-Demo-Artikel angelegt.`);
}
