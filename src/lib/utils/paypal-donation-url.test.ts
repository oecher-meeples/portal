import { describe, expect, it } from "vitest";
import { paypalDonationUrl } from "./paypal-donation-url";

describe("paypalDonationUrl (#509)", () => {
  it("hängt den festen Betrag als <betrag>EUR an", () => {
    expect(paypalDonationUrl(15)).toBe("https://paypal.me/oechermeeples/15EUR");
  });

  it("liefert ohne Betrag den Link ohne Suffix", () => {
    expect(paypalDonationUrl(null)).toBe("https://paypal.me/oechermeeples");
  });

  it("ignoriert ungültige Beträge", () => {
    expect(paypalDonationUrl(0)).toBe("https://paypal.me/oechermeeples");
    expect(paypalDonationUrl(-5)).toBe("https://paypal.me/oechermeeples");
    expect(paypalDonationUrl(2.5)).toBe("https://paypal.me/oechermeeples");
  });
});
