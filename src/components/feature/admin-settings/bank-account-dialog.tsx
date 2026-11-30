"use client";

import { useState } from "react";
import { ActionDialog } from "@/components/ui/action-dialog";
import { TextField } from "@/components/ui/field";
import { SettingsCardButton } from "@/components/feature/admin-settings/settings-card-button";
import { updateClubBankAccount } from "@/components/feature/admin-settings/actions";
import {
  DEFAULT_ACCOUNT_HOLDER,
  formatIban,
  type ClubBankAccount,
} from "@/lib/donations/club-bank-account-format";

/** „Bankverbindung"-Karte auf /admin/einstellungen (#784): IBAN, Inhaber und
 * BIC für den Überweisungs-Block der Spendenseite — nur für `bank:write`. */
export function BankAccountDialog({
  account,
}: {
  account: ClubBankAccount | null;
}) {
  const initial = {
    accountHolder: account?.accountHolder ?? DEFAULT_ACCOUNT_HOLDER,
    iban: account ? formatIban(account.iban) : "",
    bic: account?.bic ?? "",
  };
  const [form, setForm] = useState(initial);

  return (
    <ActionDialog
      trigger={
        <SettingsCardButton
          title="Bankverbindung"
          description="IBAN für Überweisungs-Spenden auf der Spendenseite."
          status={{ label: account ? "Hinterlegt" : "Nicht hinterlegt" }}
        />
      }
      title="Bankverbindung"
      description="Wird öffentlich auf der Spendenseite angezeigt. Ohne IBAN erscheint dort kein Überweisungs-Block."
      submitLabel="Speichern"
      action={() => updateClubBankAccount(form)}
      onReset={() => setForm(initial)}
    >
      <TextField
        id="bank-holder"
        label="Kontoinhaber"
        value={form.accountHolder}
        onChange={(e) =>
          setForm((p) => ({ ...p, accountHolder: e.target.value }))
        }
      />
      <TextField
        id="bank-iban"
        label="IBAN"
        hint="Leer lassen, um die Bankverbindung zu entfernen."
        value={form.iban}
        onChange={(e) => setForm((p) => ({ ...p, iban: e.target.value }))}
      />
      <TextField
        id="bank-bic"
        label="BIC (optional)"
        value={form.bic}
        onChange={(e) => setForm((p) => ({ ...p, bic: e.target.value }))}
      />
    </ActionDialog>
  );
}
