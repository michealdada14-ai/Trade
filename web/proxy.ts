import { type NextRequest, NextResponse } from "next/server";
import { AWAY, isAway } from "@/lib/auth/lock";
import { COOKIE, tokenIsValid } from "@/lib/auth/session";

/** Everything is private except these pages and files. None of them contain any of your data. */
const PUBLIC = /^\/(login|login\/check|login\/face|login\/face\/start|privacy|terms|robots\.txt|manifest\.webmanifest|sw\.js|sitemap\.xml|icon\.svg|apple-icon|opengraph-image)$/;

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (process.env.VERCEL && request.headers.get("x-forwarded-proto") === "http") {
    const url = request.nextUrl.clone();
    url.protocol = "https:";
    return NextResponse.redirect(url, 308);
  }
  // The login page used to send its form this way. A phone still showing that old copy is told to load the page afresh.
  if (pathname === "/login" && request.method === "POST" && request.headers.has("next-action")) {
    return new NextResponse(null, { status: 303, headers: { "x-action-redirect": `/login${search || "?new=1"};replace`, "Cache-Control": "no-store" } });
  }
  // A whole page being opened, not one part of a page that's already open.
  const kind = request.headers.get("sec-fetch-dest");
  const opening = kind ? kind === "document" : Boolean(request.headers.get("accept")?.includes("text/html"));
  const left = opening && isAway(request.cookies.get(AWAY)?.value);
  if (!PUBLIC.test(pathname) && (left || !tokenIsValid(request.cookies.get(COOKIE)?.value))) {
    const url = new URL("/login", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : "";
  const csp = [
    "default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev}`, "style-src 'self' 'unsafe-inline'",
    "worker-src 'self'", "img-src 'self' data:", "font-src 'self'", "connect-src 'self'", "object-src 'none'", "base-uri 'none'",
    "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  if (opening && pathname === "/login") for (const name of [COOKIE, AWAY]) response.cookies.delete(name); // locking the site means coming here
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
