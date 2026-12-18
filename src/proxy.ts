import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_SESSION_COOKIE, SESSION_COOKIE } from "@/lib/auth/cookies";

/**
 * Optimistic check only: sends visitors without the area's session cookie to that
 * area's own login page before rendering. Landlords (/app, /workspaces) and Stayly
 * staff (/admin) sign in separately. The real checks run on every request in the
 * Data Access Layer: src/lib/auth/dal.ts and src/lib/admin/auth.ts.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const admin = pathname === "/admin" || pathname.startsWith("/admin/");
  if (admin && pathname === "/admin/login") return NextResponse.next();

  if (!request.cookies.has(admin ? ADMIN_SESSION_COOKIE : SESSION_COOKIE)) {
    const url = new URL(admin ? "/admin/login" : "/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/app/:path*", "/workspaces/:path*", "/accept-terms", "/admin/:path*"],
};
