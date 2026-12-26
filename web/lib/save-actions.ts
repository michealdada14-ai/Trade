"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { COOKIE, tokenIsValid } from "./auth/session";
import { data } from "./data";
import { fromTyped, money } from "./format";
import { Ticker } from "./portfolio";
import { confirm, forget, write } from "./engine/reasons";
import { changeReasons } from "./reasons";
import { loadReport } from "./report";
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

const store = (apply: (s: Saved) => Saved, done: string) => keep(() => save(apply), done);
async function keep(run: () => Promise<void>, done: string): Promise<SaveState> {
  try { await run(); } catch (error) {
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

const PlanForm = z.object({ monthly: amount("the amount").refine((n) => n >= 1 && n <= 1_000_000, "Enter an amount from £1 to £1,000,000."), core: z.coerce.number().min(0).max(100) });
export async function savePlan(_: SaveState, form: FormData): Promise<SaveState> {
  await guard();
  const parsed = PlanForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  return store((s) => change.plan(s, { monthly: parsed.data.monthly, core: parsed.data.core / 100 }), "Saved. This page will start from these next time.");
}

const today = () => new Date().toISOString().slice(0, 10);
const answer = (missing: string) => z.string().trim().min(1, missing).max(600, "Keep each answer under 600 characters.");
const ReasonForm = z.object({ ticker: symbol, why: answer("Write why you own it, or why you'd buy it."), wrong: answer("Write what would prove you wrong.") });
export async function saveReason(_: SaveState, form: FormData): Promise<SaveState> {
  await guard();
  const parsed = ReasonForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const found = await real(parsed.data.ticker);
  if ("error" in found) return found;
  const [quote, report] = await Promise.all([data.quote(found.ticker).catch(() => null), loadReport(found.ticker).catch(() => null)]);
  if (!quote) return { error: "Today's price didn't load, so this wasn't saved. Try again in a moment." };
  const { why, wrong } = parsed.data;
  return keep(() => changeReasons((s) => write(s, {
    ticker: found.ticker, name: quote.name, quotedIn: quote.quotedIn, why, wrong, written: today(),
    then: { price: quote.price.value, quality: report?.quality.total ?? null, attractiveness: report?.attractiveness.total ?? null },
  })), `Saved your reasons for ${quote.name}.`);
}

export async function reviewReason(_: SaveState, form: FormData): Promise<SaveState> {
  await guard();
  const parsed = z.object({ ticker: Ticker, what: z.enum(["confirm", "forget"]) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "That didn't work. Reload the page and try again." };
  const { ticker, what } = parsed.data;
  return keep(() => changeReasons((s) => (what === "confirm" ? confirm(s, ticker, today()) : forget(s, ticker))), what === "confirm" ? "Noted. You'll be asked again in six months." : "Deleted.");
}
