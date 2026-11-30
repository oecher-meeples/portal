import { SpendenMockView } from "@/components/feature/spenden/spenden-mock-view";
import { getClubBankAccount } from "@/lib/donations/club-bank-account";

export default async function SpendenPage() {
  return <SpendenMockView bankAccount={await getClubBankAccount()} />;
}
