import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic check only: sends visitors without a session cookie to /login before
 * rendering. The real check (cookie → valid session → membership) runs in the
 * Data Access Layer on every request, see src/lib/auth/dal.ts.
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.has("stayly_session")) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/app/:path*", "/workspaces/:path*", "/admin/:path*"],
};
