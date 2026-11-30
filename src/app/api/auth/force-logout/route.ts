import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth/server";
import { safeInternalPath } from "@/lib/auth/safe-next-path";
import { relativeRedirect } from "@/lib/utils/relative-redirect";

/**
 * Route Handler statt Server Component (#231, #242) — nur hier dürfen wir
 * die Session-Cookies tatsächlich löschen. `requireAdminPermission()`
 * (Server Component) redirected hierher, sobald eine `admin:access`-Session
 * ihr Alter-Limit überschritten hat, statt selbst signOut() aufzurufen.
 *
 * Die Lösch-Cookies aus better-auths Antwort werden explizit auf den
 * Redirect übertragen, statt sich darauf zu verlassen, dass Next die über
 * `nextCookies()` gesetzten `cookies()` in eine selbst gebaute Response
 * übernimmt.
 */
export async function GET(request: NextRequest) {
  const { headers: authHeaders } = await auth.api.signOut({
    headers: request.headers,
    returnHeaders: true,
  });
  const next = safeInternalPath(request.nextUrl.searchParams.get("next"));
  const response = relativeRedirect(next);
  for (const cookie of authHeaders.getSetCookie()) {
    response.headers.append("set-cookie", cookie);
  }
  return response;
}
