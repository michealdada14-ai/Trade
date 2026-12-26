import { z } from "zod";
import type { Kind, Point } from "./data/types";

/** What you own. `cost` is the total you paid, in pounds. */
export const Ticker = z.string().trim().toUpperCase().regex(/^[A-Z0-9.-]{1,12}$/);
export const OwnedList = z.array(z.object({ ticker: Ticker, quantity: z.number().positive(), cost: z.number().nonnegative().optional() })).max(100);
export type Owned = z.infer<typeof OwnedList>[number];

export function readHoldings(raw: string | undefined): { holdings: Owned[]; problem: "missing" | "invalid" | null } {
  if (!raw?.trim()) return { holdings: [], problem: "missing" };
  try {
    const parsed = OwnedList.safeParse(JSON.parse(raw.replace(/[“”]/g, '"')));
    return parsed.success ? { holdings: parsed.data, problem: null } : { holdings: [], problem: "invalid" };
  } catch { return { holdings: [], problem: "invalid" }; }
}

/** `value` is null when today's price couldn't be loaded. */
export type Holding = { ticker: string; name: string; kind: Kind; quantity: number; value: number | null; cost: number | null; known?: boolean; each?: { price: number; paid: number | null; quotedIn: string } }; // `known` is false when the share couldn't be identified
export type Note = { title: string; detail: string; href?: string };
export const MAX_COMPANY = 0.08;

export function summarise(holdings: Holding[]) {
  const total = holdings.reduce((sum, h) => sum + (h.value ?? 0), 0);
  const known = holdings.filter((h) => h.value !== null && h.cost !== null);
  const cost = known.reduce((sum, h) => sum + (h.cost ?? 0), 0);
  const gain = known.reduce((sum, h) => sum + (h.value ?? 0), 0) - cost;
  const rows = holdings
    .map((h) => ({ ...h, weight: total && h.value !== null ? h.value / total : null, gain: h.cost && h.value !== null ? h.value / h.cost - 1 : null }))
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  return { total, gain: cost ? gain : null, gainPercent: cost ? gain / cost : null, rows, missing: holdings.filter((h) => h.value === null).length };
}

/** Plain rules, so it's always clear why something was flagged. */
export function attention(holdings: Holding[]): Note[] {
  const notes: Note[] = [];
  for (const h of summarise(holdings).rows) {
    if (h.kind !== "Company") continue;
    if (h.weight !== null && h.weight > MAX_COMPANY) notes.push({
      title: `${h.name} is a large position`, detail: `It's ${(h.weight * 100).toFixed(0)}% of your portfolio. The guide is ${MAX_COMPANY * 100}% or less in one company. If it halved, your whole portfolio would drop about ${(h.weight * 50).toFixed(0)}%.`,
    });
    if (h.gain !== null && h.gain < -0.3) notes.push({
      title: `${h.name} is down ${Math.abs(h.gain * 100).toFixed(0)}%`, detail: "A fall isn't by itself a reason to sell, or to buy more. Check whether the reasons you bought it are still true.", href: `/reasons#${h.ticker}`,
    });
  }
  return notes;
}

type Series = { quantity: number; prices: Point[]; rates: Point[] | null };

/** What today's shares would have been worth on each past day, in pounds. Starts once every holding has a price. */
export function pastValue(holdings: Series[], benchmark: Point[]): { date: string; portfolio: number; benchmark: number }[] {
  const follow = (points: Point[]) => {
    let i = -1;
    return (date: string) => { while (i + 1 < points.length && (points[i + 1]?.date ?? "") <= date) i++; return points[i]?.value ?? null; };
  };
  const readers = holdings.map((h) => ({ quantity: h.quantity, price: follow(h.prices), rate: h.rates ? follow(h.rates) : () => 1 }));
  if (!readers.length) return [];
  return benchmark.flatMap(({ date, value }) => {
    let total = 0;
    let complete = true;
    for (const r of readers) {
      const [price, rate] = [r.price(date), r.rate(date)];
      if (price === null || rate === null) complete = false; else total += r.quantity * price * rate;
    }
    return complete ? [{ date, portfolio: total, benchmark: value }] : [];
  });
}
