import { formatTimePlain } from "@/lib/utils/format";

/** Bremse gegen das massenhafte Auslesen von IBANs (#326): so viele Abrufe
 * je abrufender Person in diesem Fenster. */
export const IBAN_REVEAL_MAX_CALLS = 20;
export const IBAN_REVEAL_WINDOW_SECONDS = 10 * 60;

const IBAN_LIMIT_PREFIX = "Zu viele IBAN-Abrufe in kurzer Zeit.";

export function ibanLimitMessage(
  retryAfterSeconds: number,
  now: Date = new Date(),
) {
  const from = new Date(now.getTime() + retryAfterSeconds * 1000);
  return `${IBAN_LIMIT_PREFIX} Ab ${formatTimePlain(from)} Uhr kannst du wieder abrufen.`;
}

export function isIbanLimitMessage(message: string) {
  return message.startsWith(IBAN_LIMIT_PREFIX);
}
