/** Präfix der Inventarnummer privater Exemplare (#718), z. B. `pinv-12`. */
export const PRIVATE_INVENTORY_PREFIX = "pinv";

export function formatPrivateInventoryNumber(n: number): string {
  return `${PRIVATE_INVENTORY_PREFIX}-${n}`;
}

const PATTERN = /^pinv[-\s]?(\d+)$/i;

/** `pinv-12` / `pinv12` / `PINV 12` → `12`, sonst `null`. */
export function parsePrivateInventoryNumber(raw: string): number | null {
  const match = PATTERN.exec(raw.trim());
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isSafeInteger(n) && n > 0 && n <= 2_147_483_647 ? n : null;
}
