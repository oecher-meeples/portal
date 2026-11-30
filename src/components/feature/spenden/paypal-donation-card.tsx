"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import {
  DonationAmountPicker,
  FREE_AMOUNT,
} from "@/components/feature/spenden/donation-amount-picker";
import { paypalDonationUrl } from "@/lib/utils/paypal-donation-url";

/** Client-Grenze der Spendenseite: hält den gewählten Betrag, damit der
 * PayPal-Link ihn vorbelegen kann (#509). */
export function PaypalDonationCard() {
  const [amount, setAmount] = useState("15");
  const href = paypalDonationUrl(
    amount === FREE_AMOUNT ? null : Number(amount),
  );

  return (
    <Card className="gap-4">
      <CardTitle>Einmalig spenden</CardTitle>
      <DonationAmountPicker value={amount} onChange={setAmount} />
      <Button
        size="lg"
        render={<a href={href} target="_blank" rel="noopener noreferrer" />}
      >
        Mit PayPal spenden
      </Button>
      <p className="text-muted-foreground text-xs">
        Sichere Weiterleitung zu PayPal. Es werden keine Zahlungsdaten in der
        App gespeichert.
      </p>
    </Card>
  );
}
