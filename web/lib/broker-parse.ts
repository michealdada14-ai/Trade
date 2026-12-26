import { z } from "zod";
import type { Match } from "./data/types";
import { major } from "./data/yahoo-parse";

/** Reads Trading 212's replies. No network calls here, so every rule can be tested. */
const Position = z.object({
  quantity: z.number(), currentPrice: z.number(),
  instrument: z.object({ ticker: z.string(), name: z.string(), isin: z.string().nullish(), currency: z.string() }),
  walletImpact: z.object({ currency: z.string(), currentValue: z.number(), totalCost: z.number() }),
});
const Summary = z.object({ currency: z.string(), cash: z.object({ availableToTrade: z.number(), inPies: z.number().nullish(), reservedForOrders: z.number().nullish() }) });

/** `price` is in pounds, dollars and so on, never pence. `value` and `cost` are in pounds. */
export type Position = { code: string; name: string; isin: string | null; quantity: number; price: number; currency: string; value: number; cost: number };

export function parsePositions(json: unknown): Position[] {
  return z.array(Position).parse(json).filter((p) => p.quantity > 0).map(({ quantity, currentPrice, instrument, walletImpact }) => {
    if (walletImpact.currency !== "GBP") throw new Error("The account isn't in pounds");
    const { currency, divide } = major(instrument.currency);
    return { code: instrument.ticker, name: instrument.name, isin: instrument.isin ?? null, quantity, price: currentPrice / divide, currency, value: walletImpact.currentValue, cost: walletImpact.totalCost };
  });
}

/** Cash in pounds, including money set aside for orders and inside pies. */
export function parseCash(json: unknown): number {
  const { currency, cash } = Summary.parse(json);
  if (currency !== "GBP") throw new Error("The account isn't in pounds");
  return cash.availableToTrade + (cash.inPies ?? 0) + (cash.reservedForOrders ?? 0);
}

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
