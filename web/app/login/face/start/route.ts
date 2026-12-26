import { cookies } from "next/headers";
import { CHECK_COOKIE, CHECK_MINUTES, siteFrom, startLogin } from "@/lib/auth/passkeys";
import { isConfigured, sessionCookie } from "@/lib/auth/session";

/** Gives the login page a one-time question for the phone to sign. */
export async function POST(request: Request): Promise<Response> {
  const site = siteFrom(request.headers);
  if (request.headers.get("sec-fetch-site") === "cross-site" || !site || !isConfigured()) return new Response("Not allowed", { status: 403 });
  const { options, ticket } = await startLogin(site);
  (await cookies()).set(CHECK_COOKIE, ticket, { ...sessionCookie(), maxAge: CHECK_MINUTES * 60 });
  return Response.json(options, { headers: { "Cache-Control": "no-store" } });
}
