import { prisma } from "@/lib/utils/prisma";
import { isValidIban, normaliseIban } from "@/lib/utils/crypto";
import {
  DEFAULT_ACCOUNT_HOLDER,
  type ClubBankAccount,
  type ClubBankAccountInput,
} from "@/lib/donations/club-bank-account-format";

const SINGLETON_ID = "singleton";

const BIC_PATTERN = /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/;

/**
 * Prüft und normalisiert die Eingabe des Bankverbindungs-Dialogs (#784).
 * Leere IBAN = Bankverbindung entfernen (`null`), dann verschwindet der
 * Überweisungs-Block der Spendenseite.
 */
export function parseClubBankAccountInput(
  input: ClubBankAccountInput,
): { value: ClubBankAccount | null } | { error: string } {
  const iban = normaliseIban(input.iban);
  if (!iban) return { value: null };
  if (!isValidIban(iban)) {
    return { error: "Die IBAN ist ungültig (Prüfsumme stimmt nicht)." };
  }

  const bic = input.bic.replace(/\s/g, "").toUpperCase();
  if (bic && !BIC_PATTERN.test(bic)) {
    return { error: "Die BIC ist ungültig." };
  }

  return {
    value: {
      accountHolder: input.accountHolder.trim() || DEFAULT_ACCOUNT_HOLDER,
      iban,
      bic: bic || null,
    },
  };
}

/** Hinterlegte Vereins-Bankverbindung, `null` ohne IBAN. */
export async function getClubBankAccount(): Promise<ClubBankAccount | null> {
  const settings = await prisma.siteSettings.findUnique({
    where: { id: SINGLETON_ID },
    select: { bankAccountHolder: true, bankIban: true, bankBic: true },
  });
  if (!settings?.bankIban) return null;
  return {
    accountHolder: settings.bankAccountHolder ?? DEFAULT_ACCOUNT_HOLDER,
    iban: settings.bankIban,
    bic: settings.bankBic,
  };
}

export async function setClubBankAccount(
  account: ClubBankAccount | null,
): Promise<void> {
  const data = {
    bankAccountHolder: account?.accountHolder ?? null,
    bankIban: account?.iban ?? null,
    bankBic: account?.bic ?? null,
  };
  await prisma.siteSettings.upsert({
    where: { id: SINGLETON_ID },
    update: data,
    create: { id: SINGLETON_ID, ...data },
  });
}
