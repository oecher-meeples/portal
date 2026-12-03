import { Copy } from "lucide-react";
import { Card, CardTitle } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import {
  formatIban,
  type ClubBankAccount,
} from "@/lib/donations/club-bank-account-format";

/** Überweisungs-Block der Spendenseite (#784): Name und Verwendungszweck
 * stehen auf dem Kontoauszug, keine PayPal-Gebühren. */
export function BankTransferCard({ account }: { account: ClubBankAccount }) {
  const rows = [
    { label: "Kontoinhaber", value: account.accountHolder, copy: null },
    {
      label: "IBAN",
      value: formatIban(account.iban),
      copy: account.iban,
    },
    ...(account.bic
      ? [{ label: "BIC", value: account.bic, copy: account.bic }]
      : []),
  ];

  return (
    <Card className="gap-4">
      <CardTitle>Per Überweisung spenden</CardTitle>
      <dl className="flex flex-col divide-y border-t">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between gap-3 py-2.5"
          >
            <div className="min-w-0">
              <dt className="text-muted-foreground text-sm">{row.label}</dt>
              <dd className="font-mono text-sm break-all">{row.value}</dd>
            </div>
            {row.copy && (
              <CopyButton
                value={row.copy}
                label={`${row.label} kopieren`}
                icon={Copy}
                size="sm"
              />
            )}
          </div>
        ))}
      </dl>
      <p className="text-muted-foreground text-xs">
        Gern mit deinem Namen im Verwendungszweck.
      </p>
    </Card>
  );
}
