"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { clearFailures, isBlocked, recordFailure } from "./limit";
import { COOKIE, createToken, isConfigured, passwordMatches, safePath, SESSION_DAYS } from "./session";

const Login = z.object({
  password: z.string().min(1, "Enter your password.").max(200, "That password is too long."),
  website: z.string().max(0).optional(), // hidden from people, so only bots fill it in
  next: z.string().optional(),
});

export type LoginState = { error?: string };

export async function login(_: LoginState, form: FormData): Promise<LoginState> {
  if (!isConfigured()) return { error: "The site is locked until it has a password of at least 12 characters. Set APP_PASSWORD in Vercel, then redeploy." };
  const visitor = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (isBlocked(visitor)) return { error: "Too many wrong passwords. Wait 15 minutes and try again." };
  const parsed = Login.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const field = parsed.error.issues[0];
    return { error: field?.path[0] === "password" ? field.message : "That didn't work. Reload the page and try again." };
  }
  if (!passwordMatches(parsed.data.password)) {
    recordFailure(visitor);
    await new Promise((done) => setTimeout(done, 800));
    return { error: "Wrong password." };
  }
  clearFailures(visitor);
  (await cookies()).set(COOKIE, createToken(), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86_400,
  });
  redirect(safePath(parsed.data.next));
}

export async function logout(): Promise<void> {
  (await cookies()).delete(COOKIE);
  redirect("/login");
}
