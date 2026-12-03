/** `event:*`-Rechte gelten über die Helferrolle für die ganze Eventdauer (#739), alle anderen nur im Schichtblock. */
export const EVENT_KEY_PREFIX = "event:";

export function isEventPermissionKey(key: string): boolean {
  return key.startsWith(EVENT_KEY_PREFIX);
}

/** Geltungsbereich einer Helferrollen-Permission als deutscher Satzteil (Admin-Hinweis). */
export function helperGrantScopeLabel(key: string): string {
  return isEventPermissionKey(key)
    ? "für die ganze Eventdauer"
    : "während der zugewiesenen Schicht";
}
