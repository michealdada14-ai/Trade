import { cookies } from "next/headers";
import { z } from "zod";
import { checkPassword } from "@/lib/auth/limit";
import type { Problem } from "@/lib/auth/problems";
import { COOKIE, createToken, isConfigured, safePath, sessionCookie } from "@/lib/auth/session";

const Login = z.object({
  password: z.string().min(1).max(200),
  website: z.string().max(0).optional(), // hidden from people, so only bots fill it in
  next: z.string().optional(),
});

/** An ordinary form post, not a server action. Actions stop working on pages left open while a new version goes live, and nobody should be locked out by that. */
export async function POST(request: Request): Promise<Response> {
  const go = (to: string) => new Response(null, { status: 303, headers: { Location: to, "Cache-Control": "no-store" } });
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response("Not allowed", { status: 403 });
  const form = await request.formData().catch(() => null);
  const next = safePath(form?.get("next"));
  const back = (problem: Problem) => go(`/login?${new URLSearchParams({ problem, ...(next === "/" ? {} : { next }) })}`);
  if (!isConfigured()) return go("/login"); // the page explains what's missing
  const parsed = Login.safeParse(Object.fromEntries(form ?? []));
  if (!parsed.success) return back(form && !form.get("password") ? "empty" : "failed");
  const answer = await checkPassword(request.headers, parsed.data.password);
  if (answer !== "right") return back(answer);
  (await cookies()).set(COOKIE, createToken(), sessionCookie());
  return go(next);
}
