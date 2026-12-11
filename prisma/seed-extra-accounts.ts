import { prisma } from "../src/lib/utils/prisma";
import { demoDate } from "./seed-data/demo-time";
import { ensureDemoMember, ensureMeeple, upsertAuthUser } from "./seed-shared";
import { assignRole } from "./seed-roles";

const PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "demo1234";
const ADDRESS = { postalCode: "52062", city: "Aachen" };

async function account(email: string, name: string) {
  const userId = await upsertAuthUser({ email, name, password: PASSWORD });
  await assignRole(userId, "Meeple");
  return ensureMeeple(userId, name);
}

/** Konten, die `demo-accounts.ts` nicht abdeckt: Jugend, Mitglied kurz vor
 * Mitgliedschaftsende und das Systemkonto der Flohmarkt-Kasse. */
export async function seedDemoExtraAccounts() {
  const youth = await account("jugend@oecher-meeples.org", "Jugend Demo");
  await ensureDemoMember(youth.id, {
    email: "jugend@oecher-meeples.org",
    firstName: "Jugend",
    lastName: "Demo",
    birthDate: demoDate(-16 * 365),
    street: "Lousbergstraße 4",
    ...ADDRESS,
  });

  const leaving = await account(
    "kuendigung@oecher-meeples.org",
    "Kündigung Demo",
  );
  const leavingMember = await ensureDemoMember(leaving.id, {
    email: "kuendigung@oecher-meeples.org",
    firstName: "Kündigung",
    lastName: "Demo",
    birthDate: new Date("1985-04-04"),
    street: "Süsterfeldstraße 9",
    ...ADDRESS,
    joinedAt: demoDate(-800),
    resignedAt: demoDate(-20),
    membershipEndsAt: demoDate(20),
  });

  const cashier = await account(
    "flohmarktkasse@oecher-meeples.org",
    "Flohmarkt-Kasse",
  );
  await prisma.meeple.update({
    where: { id: cashier.id },
    data: { isSystemAccount: true },
  });

  return {
    leavingMemberId: leavingMember.id,
    cashierMeepleId: cashier.id,
  };
}
