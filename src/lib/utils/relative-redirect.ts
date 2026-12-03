import { NextResponse } from "next/server";

/**
 * Redirect mit relativem `Location`-Header (#772). `NextResponse.redirect(new
 * URL(path, request.url))` baut hinter Docker/Proxy die interne Bind-Adresse
 * (`0.0.0.0`) ins Ziel; der Browser löst einen relativen Header gegen die
 * Adresse auf, unter der er die Seite tatsächlich aufgerufen hat.
 */
export function relativeRedirect(location: string, status = 307) {
  return new NextResponse(null, { status, headers: { location } });
}
