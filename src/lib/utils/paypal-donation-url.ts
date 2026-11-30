const PAYPAL_DONATION_BASE_URL = "https://paypal.me/oechermeeples";

/**
 * Spenden-Link zu paypal.me (#509). Mit festem Betrag wird er vorausgefüllt
 * (`…/15EUR`); ohne Betrag („Frei") bleibt der Link ohne Suffix.
 */
export function paypalDonationUrl(amountEuro: number | null): string {
  if (amountEuro === null || !Number.isInteger(amountEuro) || amountEuro <= 0) {
    return PAYPAL_DONATION_BASE_URL;
  }
  return `${PAYPAL_DONATION_BASE_URL}/${amountEuro}EUR`;
}
