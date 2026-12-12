import { NextResponse, type NextRequest } from "next/server";

/** Set in client/.env.local; must match SESSION_COOKIE_NAME in server/.env. */
const SESSION_COOKIE = process.env.SESSION_COOKIE_NAME || "sk_session";
const AUTH_PAGES = ["/signin", "/signup"];

/**
 * Optimistic check only: is there a session cookie at all? The FastAPI server validates the session
 * on every API call; an expired cookie gets a 401 there and the client sends the user to /signin.
 */
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hasSession = req.cookies.has(SESSION_COOKIE);
  const isAuthPage = AUTH_PAGES.includes(pathname);

  if (!hasSession && !isAuthPage) {
    const url = new URL("/signin", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (hasSession && isAuthPage) {
    return NextResponse.redirect(new URL("/", req.url));
  }
  return NextResponse.next();
}

export const config = {
  // Skip the API (FastAPI does its own auth), Next.js internals and static files.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|ico|webp)$).*)"],
};
