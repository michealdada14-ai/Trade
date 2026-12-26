"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ask } from "./analyst";
import { COOKIE, tokenIsValid } from "./auth/session";
import { Refused } from "./engine/book";
import { Ticker } from "./portfolio";

const Ask = z.object({
  ticker: Ticker.or(z.never()).catch(""), mode: z.enum(["quick", "deep"]).catch("quick"), again: z.string().optional(),
  question: z.string().trim().min(8, "Ask a full question, such as: is this a good long-term investment?").max(400, "Keep the question under 400 characters."),
});

/** Actions can be called directly, so this checks the login before anything that costs money. */
export async function askAnalyst(_: { error?: string }, form: FormData): Promise<{ error?: string }> {
  if (!tokenIsValid((await cookies()).get(COOKIE)?.value)) redirect("/login");
  const parsed = Ask.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { ticker, mode, question, again } = parsed.data;
  if (!ticker) return { error: "Enter a ticker, such as NVDA or BME.L." };
  let id: string;
  try { id = await ask({ ticker, mode, question, again: again === "yes" }); } catch (error) {
    if (error instanceof Refused) return { error: error.message };
    console.error("The analyst failed:", error instanceof Error ? error.name : "unknown");
    return { error: "That didn't work. Refresh this page to see whether the answer was saved before trying again." };
  }
  redirect(`/analyst?report=${id}`);
}
