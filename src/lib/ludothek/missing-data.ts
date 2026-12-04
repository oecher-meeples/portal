/**
 * Was einem Titel oder Vereinsexemplar fehlen kann — die eine Definition für
 * die Seite „Korrekturen“ (#1010) und ihren CSV-Export (#1025). Clientsicher.
 */
import type { GameZustand } from "@/lib/ludothek/holdings";

export const isMissing = {
  bggId: (title: { bggId: number | null }) => title.bggId === null,
  ean: (title: { eans: readonly string[] }) => title.eans.length === 0,
  inventoryNumber: (copy: { inventoryNumber: number | null }) =>
    copy.inventoryNumber === null,
  version: (copy: { versionId: string | null }) => !copy.versionId,
  language: (copy: { ruleBookLanguages: readonly unknown[] }) =>
    copy.ruleBookLanguages.length === 0,
  location: (copy: { zustand: GameZustand }) =>
    copy.zustand === "nicht-erfasst",
  /** 0 € gilt als erfasst. */
  value: (copy: { valueCents: number | null }) => copy.valueCents === null,
  acquiredOn: (copy: { acquiredOn: string | null }) => !copy.acquiredOn,
  neverChecked: (copy: { lastCheckedAt: string | null }) => !copy.lastCheckedAt,
};

export type MissingKey = keyof typeof isMissing;

/** Alles, was die Kriterien zusammen über ein Exemplar samt Titel wissen
 * müssen. */
export type MissingSubject = {
  bggId: number | null;
  eans: readonly string[];
  inventoryNumber: number | null;
  versionId: string | null;
  ruleBookLanguages: readonly unknown[];
  zustand: GameZustand;
  valueCents: number | null;
  acquiredOn: string | null;
  lastCheckedAt: string | null;
};

export function hasGap(key: MissingKey, subject: MissingSubject): boolean {
  return (isMissing[key] as (value: MissingSubject) => boolean)(subject);
}
