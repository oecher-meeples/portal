/** Niemand gibt die eigene Login-Sperre frei (#858). */
export const OWN_LOCK_MESSAGE =
  "Die eigene Login-Sperre kannst du nicht selbst freigeben.";

export function isOwnLoginEmail(
  ownEmail: string | null | undefined,
  email: string | null | undefined,
) {
  if (!ownEmail || !email) return false;
  return ownEmail.trim().toLowerCase() === email.trim().toLowerCase();
}
