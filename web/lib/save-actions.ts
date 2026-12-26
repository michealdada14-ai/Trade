"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { COOKIE, tokenIsValid } from "./auth/session";
import { data } from "./data";
import { fromTyped, money } from "./format";
import { Ticker } from "./portfolio";
import { change, type Saved } from "./saved";
import { save } from "./store";

export type SaveState = { error?: string; done?: string };

const amount = (name: string) => z.string().trim().transform((v) => v.replace(/[£$,\s]/g, "")).pipe(z.string().regex(/^\d*\.?\d+$/, `Enter ${name} as a number, such as 12.5.`)).transform(Number);
const optional = (name: string) => z.string().trim().transform((v, ctx) => {
  if (!v) return undefined;
  const parsed = amount(name).safeParse(v);
  if (parsed.success) return parsed.data;
  ctx.addIssue({ code: "custom", message: parsed.error.issues[0]?.message ?? "Enter a number." });
  return z.NEVER;
});
const symbol = Ticker.or(z.never()).catch("");
const Hold = z.object({ ticker: symbol, quantity: amount("the number of shares").refine((n) => n > 0 && n < 1e12, "Enter more than 0 shares."), cost: optional("what you paid") });
const Watch = z.object({ ticker: symbol, target: optional("your target price").refine((n) => n === undefined || n > 0, "Enter a target above 0."), note: z.string().trim().max(300, "Keep the note under 300 characters.").optional() });

/** Actions can be called directly, so each one checks the login itself. */
async function guard() {
  if (!tokenIsValid((await cookies()).get(COOKIE)?.value)) redirect("/login");
}

async function store(apply: (s: Saved) => Saved, done: string): Promise<SaveState> {
  try { await save(apply); } catch (error) {
    console.error("Saving failed:", error instanceof Error ? error.name : "unknown");
    return { error: "That didn't save. Try again in a moment." };
  }
  revalidatePath("/", "layout");
  return { done };
}

async function real(ticker: string): Promise<{ ticker: string; quotedIn: string } | { error: string }> {
  if (!ticker) return { error: "Enter a ticker, such as NVDA or TSCO.L." };
  const quote = await data.quote(ticker).catch(() => undefined);
  if (quote === undefined) return { error: "The price service didn't respond, so the ticker couldn't be checked. Try again in a moment." };
  return quote ? { ticker: quote.ticker, quotedIn: quote.quotedIn } : { error: `There's no share or fund called ${ticker}. UK ones end in .L, such as TSCO.L.` };
}

export async function saveHolding(_: SaveState, form: FormData): Promise<SaveState> {
  await guard();
  const parsed = Hold.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const found = await real(parsed.data.ticker);
  if ("error" in found) return found;
  const { quantity, cost } = parsed.data;
  return store((s) => change.own(s, { ticker: found.ticker, quantity, ...(cost === undefined ? {} : { cost }) }), `Saved ${found.ticker}.`);
}

export async function saveWatch(_: SaveState, form: FormData): Promise<SaveState> {
  await guard();
  const parsed = Watch.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const found = await real(parsed.data.ticker);
  if ("error" in found) return found;
  const { note } = parsed.data;
  const target = parsed.data.target && fromTyped(parsed.data.target, found.quotedIn);
  const added = new Date().toISOString().slice(0, 10);
  return store((s) => change.watch(s, { ticker: found.ticker, added, ...(target ? { target } : {}), ...(note ? { note } : {}) }), `${found.ticker} is on your watchlist${target ? ` at ${money(target, found.quotedIn)}` : ""}.`);
}

export async function removeItem(_: SaveState, form: FormData): Promise<SaveState> {
  await guard();
  const parsed = z.object({ ticker: Ticker, list: z.enum(["sell", "unwatch"]) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "That didn't work. Reload the page and try again." };
  return store((s) => change[parsed.data.list](s, parsed.data.ticker), `Removed ${parsed.data.ticker}.`);
}
