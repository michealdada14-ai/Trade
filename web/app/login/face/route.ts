import { cookies } from "next/headers";
import { after } from "next/server";
import { CHECK_COOKIE, finishLogin, KNOWN_COOKIE, noteUse, siteFrom } from "@/lib/auth/passkeys";
import { COOKIE, createToken, sessionCookie } from "@/lib/auth/session";

const say = (body: { problem?: "old" | "failed" }) => Response.json(body, { status: body.problem ? 401 : 200, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request): Promise<Response> {
  const site = siteFrom(request.headers);
  if (request.headers.get("sec-fetch-site") === "cross-site" || !site) return new Response("Not allowed", { status: 403 });
  const jar = await cookies();
  const ticket = jar.get(CHECK_COOKIE)?.value;
  jar.delete(CHECK_COOKIE); // each question is good for one try
  const result = await finishLogin(site, ticket, await request.json().catch(() => null)).catch((error: unknown) => {
    console.error("Passkey login failed:", error instanceof Error ? error.name : "unknown");
    return "failed" as const;
  });
  if (typeof result === "string") return say({ problem: result });
  jar.set(COOKIE, createToken(), sessionCookie());
  jar.set(KNOWN_COOKIE, "1", { ...sessionCookie(), maxAge: 400 * 86_400 });
  after(() => noteUse(result).catch(() => console.error("Couldn't note a passkey's last use")));
  return say({});
}
