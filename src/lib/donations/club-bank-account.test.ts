import { beforeEach, describe, expect, it, vi } from "vitest";
import { prismaMock } from "@/lib/__mocks__/prisma";

vi.mock("@/lib/utils/prisma", () => ({ prisma: prismaMock }));

const { DEFAULT_ACCOUNT_HOLDER, formatIban } =
  await import("./club-bank-account-format");
const { getClubBankAccount, parseClubBankAccountInput, setClubBankAccount } =
  await import("./club-bank-account");

const VALID_IBAN = "DE89 3704 0044 0532 0130 00";

describe("parseClubBankAccountInput (#784)", () => {
  it("normalisiert IBAN/BIC und übernimmt den Inhaber", () => {
    expect(
      parseClubBankAccountInput({
        accountHolder: " Oecher Meeples e. V. ",
        iban: VALID_IBAN.toLowerCase(),
        bic: "coba de ff 370",
      }),
    ).toEqual({
      value: {
        accountHolder: "Oecher Meeples e. V.",
        iban: "DE89370400440532013000",
        bic: "COBADEFF370",
      },
    });
  });

  it("nutzt den Standard-Inhaber und lässt die BIC weg, wenn leer", () => {
    expect(
      parseClubBankAccountInput({
        accountHolder: "",
        iban: VALID_IBAN,
        bic: "",
      }),
    ).toEqual({
      value: {
        accountHolder: DEFAULT_ACCOUNT_HOLDER,
        iban: "DE89370400440532013000",
        bic: null,
      },
    });
  });

  it("lehnt eine IBAN mit falscher Prüfsumme ab", () => {
    const result = parseClubBankAccountInput({
      accountHolder: "",
      iban: "DE89 3704 0044 0532 0130 01",
      bic: "",
    });
    expect(result).toHaveProperty("error");
  });

  it("lehnt eine ungültige BIC ab", () => {
    const result = parseClubBankAccountInput({
      accountHolder: "",
      iban: VALID_IBAN,
      bic: "123",
    });
    expect(result).toHaveProperty("error");
  });

  it("entfernt die Bankverbindung bei leerer IBAN", () => {
    expect(
      parseClubBankAccountInput({ accountHolder: "x", iban: " ", bic: "" }),
    ).toEqual({ value: null });
  });
});

describe("formatIban", () => {
  it("gruppiert in Vierer-Blöcke", () => {
    expect(formatIban("DE89370400440532013000")).toBe(
      "DE89 3704 0044 0532 0130 00",
    );
  });
});

describe("getClubBankAccount / setClubBankAccount", () => {
  beforeEach(() => vi.clearAllMocks());

  it("liefert null ohne hinterlegte IBAN", async () => {
    prismaMock.siteSettings.findUnique.mockResolvedValue({
      bankAccountHolder: "X",
      bankIban: null,
      bankBic: null,
    } as never);
    expect(await getClubBankAccount()).toBeNull();

    prismaMock.siteSettings.findUnique.mockResolvedValue(null);
    expect(await getClubBankAccount()).toBeNull();
  });

  it("liefert Inhaber-Default, wenn nur die IBAN gesetzt ist", async () => {
    prismaMock.siteSettings.findUnique.mockResolvedValue({
      bankAccountHolder: null,
      bankIban: "DE89370400440532013000",
      bankBic: null,
    } as never);
    expect(await getClubBankAccount()).toEqual({
      accountHolder: DEFAULT_ACCOUNT_HOLDER,
      iban: "DE89370400440532013000",
      bic: null,
    });
  });

  it("schreibt null-Felder beim Entfernen", async () => {
    await setClubBankAccount(null);
    expect(prismaMock.siteSettings.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: { bankAccountHolder: null, bankIban: null, bankBic: null },
      }),
    );
  });
});
