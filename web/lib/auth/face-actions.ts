"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { deviceFrom } from "./device";
import { checkPassword } from "./limit";
import { CHECK_COOKIE, CHECK_MINUTES, finishAdd, KNOWN_COOKIE, knownCookie, removeKey, siteFrom, startAdd } from "./passkeys";
import { PROBLEMS } from "./problems";
import { COOKIE, isRecent, sessionCookie, tokenIsValid } from "./session";

/** Actions can be called directly, so each one checks the login itself. */
async function guard() {
  if (!tokenIsValid((await cookies()).get(COOKIE)?.value)) redirect("/login");
}
const trouble = (what: string) => (error: unknown) => { console.error(`${what} a passkey failed:`, error instanceof Error ? error.name : "unknown"); return null; };

/** Unless you've only just logged in, it asks for the password again, so a device left open can't be used to add someone else's. */
export async function startFace(password?: unknown): Promise<{ options: Awaited<ReturnType<typeof startAdd>>["options"] } | { error: string }> {
  await guard();
  const sent = await headers();
  if (password !== undefined || !isRecent((await cookies()).get(COOKIE)?.value)) {
    const typed = z.string().min(1).max(200).safeParse(password);
    if (!typed.success) return { error: PROBLEMS.empty };
    const answer = await checkPassword(sent, typed.data);
    if (answer !== "right") return { error: PROBLEMS[answer] };
  }
  const site = siteFrom(sent);
  const started = site && (await startAdd(site).catch(trouble("Starting")));
  if (!started) return { error: PROBLEMS.failed };
  (await cookies()).set(CHECK_COOKIE, started.ticket, { ...sessionCookie(), maxAge: CHECK_MINUTES * 60 });
  return { options: started.options };
}

export async function finishFace(reply: unknown): Promise<{ error?: string }> {
  await guard();
  const [sent, jar] = [await headers(), await cookies()];
  const site = siteFrom(sent);
  const added = site && (await finishAdd(site, jar.get(CHECK_COOKIE)?.value, reply, deviceFrom(sent.get("user-agent"))).catch(trouble("Saving")));
  jar.delete(CHECK_COOKIE);
  if (!added) return { error: "That didn't save. Start again with your password." };
  jar.set(KNOWN_COOKIE, added, knownCookie());
  revalidatePath("/settings");
  return {};
}

export async function removeFace(_: { error?: string }, form: FormData): Promise<{ error?: string }> {
  await guard();
  const id = z.string().regex(/^[\w-]{1,4000}$/).safeParse(form.get("id"));
  const removed = id.success && (await removeKey(id.data).then(() => true, trouble("Removing")));
  if (!removed) return { error: "That didn't work. Try again in a moment." };
  const jar = await cookies();
  if (jar.get(KNOWN_COOKIE)?.value === id.data) jar.delete(KNOWN_COOKIE);
  revalidatePath("/settings");
  return {};
}
