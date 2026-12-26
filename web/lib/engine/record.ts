import { z } from "zod";
import type { Point } from "../data/types";
import { Ticker } from "../portfolio";
import type { Idea } from "./ideas";
import { priceOn } from "./plan";
import { daysBetween } from "./reasons";

/** Keeps every suggestion this site makes, so they can be checked against simply buying the fund. */
const Entry = z.object({ ticker: Ticker, name: z.string(), label: z.string(), date: z.string() });
export type Entry = z.infer<typeof Entry>;
export const Ledger = z.object({ version: z.literal(1), list: z.array(Entry) });
export type Ledger = z.infer<typeof Ledger>;
export const EMPTY_LEDGER: Ledger = { version: 1, list: [] };

const GAP = 30; // days. A price hovering around the suggested one shouldn't fill the record.
const KEEP = 1500;

/** Only adds a line when the suggestion for a company has changed. Returns the same object when there's nothing to add. */
export function add(ledger: Ledger, seen: { ticker: string; name: string; label: string }[], today: string): Ledger {
  const fresh = seen.filter((s, i) => {
    if (s.label === "Not enough data" || seen.findIndex((x) => x.ticker === s.ticker) !== i) return false;
    const last = ledger.list.findLast((e) => e.ticker === s.ticker);
    return !last || (last.label !== s.label && daysBetween(last.date, today) >= GAP);
  });
  return fresh.length ? { ...ledger, list: [...ledger.list, ...fresh.map(({ ticker, name, label }) => ({ ticker, name, label, date: today }))].slice(-KEEP) } : ledger;
}

export const GROUPS: { name: string; means: string; labels: Idea["label"][] }[] = [
  { name: "Looked worth buying", means: "These should beat the fund if the rules work.", labels: ["Consider", "Consider more"] },
  { name: "Good, but not at that price", means: "If these beat the fund by a lot, the rules are too strict on price.", labels: ["Hold", "Wait for a lower price"] },
  { name: "Not good enough", means: "These should do worse than the fund if the rules work.", labels: ["Rethink", "Don't add yet", "Keep watching"] },
];

/** Growth since a date, in pounds. Price history already allows for share splits. Dividends aren't counted. */
export function since(prices: Point[], rates: Point[] | null, date: string): number | null {
  const [then, now] = [priceOn(prices, date), prices.at(-1)?.value];
  const [rateThen, rateNow] = rates ? [priceOn(rates, date), rates.at(-1)?.value] : [1, 1];
  return then && now && rateThen && rateNow ? (now * rateNow) / (then * rateThen) - 1 : null;
}
