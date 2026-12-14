/**
 * Login- und Member-Stammdaten für die festen Demo-/Test-Accounts (Admin,
 * Rollen-Accounts, Demo-Meeples). Bis #297-Nachzügler-Fix (siehe Seed-Korrektur
 * production-Reseed) bekamen diese nur ein `Meeple` (Login), kein begleitendes
 * `Member` (Vereinsmitgliedschaft, #328) — jetzt vollständig, inkl. Adresse und
 * IBAN, analog zur Musterfamilie (`demo-family.ts`).
 */

export type DemoAccount = {
  email: string;
  password: string;
  name: string;
  firstName: string;
  lastName: string;
  birthDate: Date;
  street: string;
  postalCode: string;
  city: string;
  iban: string;
};

export const ADMIN_ACCOUNT: DemoAccount = {
  email: process.env.SEED_ADMIN_EMAIL ?? "admin@jan-herwig.de",
  password: process.env.SEED_ADMIN_PASSWORD ?? "admin",
  name: "Admin",
  firstName: "Admin",
  lastName: "Account",
  birthDate: new Date("1990-01-01"),
  street: "Pontstraße 3",
  postalCode: "52062",
  city: "Aachen",
  iban: "DE27370501980000012345",
};
