import { prisma } from "../src/lib/utils/prisma";
import { seedDemoAdminExtras } from "./seed-admin-extras";
import { seedDemoBringBuy } from "./seed-bringbuy";
import { seedDemoEvents } from "./seed-events";
import { seedDemoExtraAccounts } from "./seed-extra-accounts";
import { seedDemoHistoryExtras } from "./seed-history-extras";
import { seedDemoLudothekExtras } from "./seed-ludothek-extras";
import { seedDemoMemberExtras } from "./seed-members-extras";
import { seedDemoNewsExtras } from "./seed-news-extras";

/** Demodaten für die Funktionen, die der Grund-Seed nicht abdeckt (#531).
 * Alles mit festen Schlüsseln, damit ein Re-Seed nichts verdoppelt und die
 * Datumswerte auf „heute“ nachzieht. */
export async function seedDemoFeatures(
  meepleIdByKey: Map<string, string>,
  memberIds: string[],
) {
  const accounts = await seedDemoExtraAccounts();
  const meeple = (key: string) => {
    const id = meepleIdByKey.get(key);
    if (!id) throw new Error(`Demo-Meeple „${key}“ fehlt.`);
    return id;
  };
  const admin = await prisma.meeple.findUniqueOrThrow({
    where: { id: meeple("admin") },
  });
  const context = {
    meeple,
    memberIds,
    adminUserId: admin.neonAuthUserId!,
    cashierMeepleId: accounts.cashierMeepleId,
    leavingMemberId: accounts.leavingMemberId,
  };

  await seedDemoEvents(context);
  await seedDemoBringBuy(context);
  await seedDemoLudothekExtras(context);
  await seedDemoHistoryExtras(context);
  await seedDemoMemberExtras(context);
  await seedDemoNewsExtras();
  await seedDemoAdminExtras(context);
}
