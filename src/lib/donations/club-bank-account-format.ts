/** Clientsichere Teile der Vereins-Bankverbindung (#784) — ohne Prisma und
 * Node-Crypto, damit Dialog und Spendenseite sie importieren dürfen. */

/** Kontoinhaber, solange keiner hinterlegt ist. */
export const DEFAULT_ACCOUNT_HOLDER = "Oecher Meeples e. V.";

export type ClubBankAccount = {
  accountHolder: string;
  iban: string;
  bic: string | null;
};

export type ClubBankAccountInput = {
  accountHolder: string;
  iban: string;
  bic: string;
};

/** IBAN in Vierergruppen für die Anzeige („DE89 3704 0044 …"). */
export function formatIban(iban: string): string {
  return iban
    .replace(/[\s-]/g, "")
    .toUpperCase()
    .replace(/(.{4})(?=.)/g, "$1 ");
}
