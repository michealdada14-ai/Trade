import { cookies } from "next/headers";
import { COOKIE, renewToken, sessionCookie } from "@/lib/auth/session";

/** An open page calls this while it's in front of you. Once the calls stop, the login runs out by itself. */
export async function POST(): Promise<Response> {
  const jar = await cookies();
  const token = renewToken(jar.get(COOKIE)?.value);
  if (!token) return new Response(null, { status: 401 });
  jar.set(COOKIE, token, sessionCookie());
  return Response.json({ version: process.env.VERCEL_DEPLOYMENT_ID ?? "local" }, { headers: { "Cache-Control": "no-store" } });
}
