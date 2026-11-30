"use client";

import { PillToggle } from "@/components/ui/pill-toggle";

export const FREE_AMOUNT = "frei";

const AMOUNTS = [
  { label: "5 €", value: "5" },
  { label: "15 €", value: "15" },
  { label: "30 €", value: "30" },
  { label: "Frei", value: FREE_AMOUNT },
];

export function DonationAmountPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return <PillToggle options={AMOUNTS} value={value} onChange={onChange} />;
}
