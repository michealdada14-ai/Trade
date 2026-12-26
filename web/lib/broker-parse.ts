import { z } from "zod";
import type { Match } from "./data/types";
import { major, quotedIn } from "./data/yahoo-parse";

/** Reads Trading 212's replies. No network calls here, so every rule can be tested. */
const Position = z.object({
  quantity: z.number(), currentPrice: z.number(), averagePricePaid: z.number(),
  instrument: z.object({ ticker: z.string(), name: z.string(), isin: z.string().nullish(), currency: z.string() }),
  walletImpact: z.object({ currency: z.string(), currentValue: z.number(), totalCost: z.number() }),
});
const Summary = z.object({ currency: z.string(), cash: z.object({ availableToTrade: z.number(), inPies: z.number().nullish(), reservedForOrders: z.number().nullish() }) });

/** `price` and `paid` are for one share, in pounds, dollars and so on, never pence. `value` and `cost` are in pounds. */
export type Position = { code: string; name: string; isin: string | null; quantity: number; price: number; paid: number; currency: string; quotedIn: string; value: number; cost: number };

export function parsePositions(json: unknown): Position[] {
  return z.array(Position).parse(json).filter((p) => p.quantity > 0).map(({ quantity, currentPrice, averagePricePaid, instrument, walletImpact }) => {
    if (walletImpact.currency !== "GBP") throw new Error("The account isn't in pounds");
    const { currency, divide } = major(instrument.currency);
    return { code: instrument.ticker, name: instrument.name, isin: instrument.isin ?? null, quantity, price: currentPrice / divide, paid: averagePricePaid / divide, currency, quotedIn: quotedIn(instrument.currency), value: walletImpact.currentValue, cost: walletImpact.totalCost };
  });
}

/** Cash in pounds, including money set aside for orders and inside pies. */
export function parseCash(json: unknown): number {
  const { currency, cash } = Summary.parse(json);
  if (currency !== "GBP") throw new Error("The account isn't in pounds");
  return cash.availableToTrade + (cash.inPies ?? 0) + (cash.reservedForOrders ?? 0);
}

/** One line of history. Money is in the account's currency, except `price`, which is for one share. */
export type Trade = { date: string; name: string; what: string; quantity: number; price: number; quotedIn: string; value: number; currency: string; profit: number | null };
export type Payment = { date: string; name: string; amount: number; currency: string };
export type Movement = { date: string; what: string; amount: number; currency: string };
export type Page<T> = { items: T[]; unread: number; next: string | null };

const Instrument = z.object({ name: z.string(), currency: z.string() });
const Filled = z.object({
  order: z.object({ side: z.enum(["BUY", "SELL"]).nullish(), instrument: Instrument }),
  fill: z.object({ filledAt: z.string(), price: z.number(), quantity: z.number(), type: z.string().nullish(), walletImpact: z.object({ currency: z.string(), netValue: z.number(), realisedProfitLoss: z.number().nullish() }) }),
});
const Paid = z.object({ amount: z.number(), currency: z.string().nullish(), paidOn: z.string(), instrument: Instrument });
const Moved = z.object({ amount: z.number(), currency: z.string(), dateTime: z.string(), type: z.string() });
const words = (code: string) => { const text = code.replaceAll("_", " ").toLowerCase(); return text.charAt(0).toUpperCase() + text.slice(1); };

/** Only the page markers are taken from the reply, never an address to visit. Transactions need `time` as well as `cursor`, and leave out the address. */
function marker(path: string | null | undefined): string | null {
  const given = new URLSearchParams(path?.split("?").at(-1));
  const cursor = given.get("cursor");
  const time = given.get("time");
  return cursor ? new URLSearchParams({ cursor, ...(time ? { time } : {}) }).toString() : null;
}

/** Lines that can't be read are counted rather than hidden. */
function page<T>(json: unknown, read: (item: unknown) => T | null | "unread"): Page<T> {
  const { items, nextPagePath } = z.object({ items: z.array(z.unknown()), nextPagePath: z.string().nullish() }).parse(json);
  const all = items.map(read);
  return {
    items: all.filter((i): i is Exclude<typeof i, null | "unread"> => i !== null && i !== "unread"), unread: all.filter((i) => i === "unread").length,
    next: marker(nextPagePath),
  };
}

/** Orders that never went through have no `fill`, so they're left out. */
export const parseTrades = (json: unknown) => page<Trade>(json, (item) => {
  if (!(item as { fill?: unknown } | null)?.fill) return null;
  const read = Filled.safeParse(item);
  if (!read.success) return "unread";
  const { order: { side, instrument }, fill } = read.data;
  const trade = !fill.type || fill.type === "TRADE";
  return {
    date: fill.filledAt.slice(0, 10), name: instrument.name, what: trade ? (side === "SELL" || (!side && fill.quantity < 0) ? "Sold" : "Bought") : words(fill.type ?? ""), quantity: Math.abs(fill.quantity),
    price: fill.price / major(instrument.currency).divide, quotedIn: quotedIn(instrument.currency), value: Math.abs(fill.walletImpact.netValue), currency: fill.walletImpact.currency, profit: fill.walletImpact.realisedProfitLoss || null,
  };
});
export const parseDividends = (json: unknown) => page<Payment>(json, (item) => {
  const read = Paid.safeParse(item);
  return read.success ? { date: read.data.paidOn.slice(0, 10), name: read.data.instrument.name, amount: read.data.amount, currency: read.data.currency ?? "GBP" } : "unread";
});
export const parseMovements = (json: unknown) => page<Movement>(json, (item) => {
  const read = Moved.safeParse(item);
  if (!read.success) return "unread";
  const { type, amount, currency, dateTime } = read.data;
  return { date: dateTime.slice(0, 10), what: type === "WITHDRAW" ? "Withdrawal" : words(type), amount: type === "WITHDRAW" || type === "FEE" ? -Math.abs(amount) : amount, currency };
});

/** The small letter at the end of a Trading 212 code says where it trades. */
const PLACES: Record<string, string> = { l: ".L", d: ".DE", p: ".PA", a: ".AS", m: ".MI", e: ".MC", s: ".SW" };
/** AAPL_US_EQ becomes AAPL, and VUAGl_EQ becomes VUAG.L. */
export function fromCode(code: string): string {
  const [first = "", ...rest] = code.replace(/_EQ$/, "").split("_");
  const country = rest.at(-1);
  if (country === "US") return [first, ...rest.slice(0, -1)].join("-");
  if (country === "CA") return `${first}.TO`;
  const place = PLACES[first.slice(-1)];
  return place ? first.slice(0, -1) + place : first;
}

const market = (ticker: string) => /\.[A-Z]+$/.exec(ticker)?.[0] ?? "";
/**
 * Trading 212 can keep an old code after a company changes its name, so the international ID decides, not the code alone.
 * `matches` says whether the guess trades at the price Trading 212 shows. null means it couldn't be identified for certain.
 */
export function identify(guess: string, listed: Match[], matches: boolean): string | null {
  if (matches || listed.some((m) => m.ticker === guess)) return guess;
  return listed.find((m) => market(m.ticker) === market(guess))?.ticker ?? null;
}
export const samePrice = (a: { value: number; currency: string | null } | null, b: { price: number; currency: string }) => a !== null && a.currency === b.currency && Math.abs(a.value / b.price - 1) < 0.1;
