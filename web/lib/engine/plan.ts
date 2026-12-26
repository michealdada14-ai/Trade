import type { Point } from "../data/types";

/** The sums behind the Next investment page. Everything here is in pounds. */
export const ALLOWANCE = 20_000; // a year, across all your ISAs
export const CORE = 0.8; // the share of a portfolio that starts in funds, until you choose your own
const MOST = 3; // companies to add to at once
const SMALLEST = 10; // pounds in one company
const EACH = 0.5; // the most of one payment that can go to a single company

/** The latest price on or before a date. */
export function priceOn(points: Point[], date: string): number | null {
  let found: number | null = null;
  for (const p of points) { if (p.date > date) break; found = p.value; }
  return found;
}

/** The UK tax year starts on 6 April. */
export const taxYear = (today: string): string => { const y = Number(today.slice(0, 4)); return today.slice(5) >= "04-06" ? `${y}-04-06` : `${y - 1}-04-06`; };

type Move = { date: string; what: string; amount: number; currency: string };
const isFlow = (m: Move) => /deposit|withdraw|transfer/i.test(m.what);
/** Withdrawals aren't taken off, because only some ISAs let you put money back. */
export const paidInSince = (moves: Move[], from: string): number => moves.filter((m) => /deposit/i.test(m.what) && m.date >= from && m.currency === "GBP").reduce((sum, m) => sum + m.amount, 0);

export type Against = { paidIn: number; yours: number; fund: number; since: string };
/**
 * What your deposits would be worth now if each had gone into the fund on the day you paid it in.
 * `cost` and `cash` are what you hold now, and `earned` is dividends, interest and profits already taken. Together they show whether any deposits are missing.
 */
export function againstFund(moves: Move[], fund: Point[], now: { value: number; cost: number; cash: number; earned: number }): Against | "incomplete" | null {
  const flows = moves.filter(isFlow).toSorted((a, b) => a.date.localeCompare(b.date));
  const [first, latest] = [flows[0], fund.at(-1)];
  if (!first || !latest) return null;
  let [units, paidIn] = [0, 0];
  for (const f of flows) {
    const price = priceOn(fund, f.date);
    if (price === null || f.currency !== "GBP") return "incomplete";
    units += f.amount / price;
    paidIn += f.amount;
    if (units < -1e-6) return "incomplete";
  }
  if (paidIn <= 0 || Math.abs(now.cost + now.cash - paidIn - now.earned) > paidIn * 0.1) return "incomplete";
  return { paidIn, yours: now.value + now.cash, fund: units * latest.value, since: first.date };
}

export type Choice = { ticker: string; name: string; room: number; why: string; fee: number }; // `fee` is the share of a purchase lost to costs
export type Split = { fund: number; companies: { choice: Choice; amount: number }[]; reason: "funds first" | "none ready" | "split" };

/** Funds are topped up to `core` first. Only what's left can go to companies, and only ones that pass every rule. */
export function splitMoney(amount: number, funds: number, companies: number, core: number, choices: Choice[]): Split {
  const spare = Math.min(amount, Math.max(0, (1 - core) * (funds + companies + amount) - companies));
  if (spare < SMALLEST) return { fund: amount, companies: [], reason: "funds first" };
  const most = (c: Choice) => Math.min(c.room, amount * EACH);
  const ready = choices.filter((c) => most(c) >= SMALLEST).slice(0, Math.min(MOST, Math.floor(spare / SMALLEST)));
  let left = spare;
  // Smallest room first, so whatever one company can't take is shared between the rest.
  const shares = ready.toSorted((a, b) => most(a) - most(b)).map((choice, i, all) => {
    const part = Math.floor(Math.min(most(choice), left / (all.length - i)) + 1e-6);
    left -= part;
    return { choice, amount: part };
  }).filter((s) => s.amount >= SMALLEST).sort((a, b) => b.amount - a.amount);
  const used = shares.reduce((sum, s) => sum + s.amount, 0);
  return { fund: amount - used, companies: shares, reason: shares.length ? "split" : "none ready" };
}

/** Trading 212 charges 0.15% to change currency. Most UK shares also carry 0.5% stamp duty, but funds don't. */
export const buyingCost = (quotedIn: string, ticker: string): number => (!["GBP", "GBX"].includes(quotedIn) ? 0.0015 : ticker.endsWith(".L") ? 0.005 : 0);

/** Paid in at the end of each month. `yearly` is a steady growth rate, which real markets never give. */
export function grow(start: number, monthly: number, years: number, yearly: number): number {
  const rate = (1 + yearly) ** (1 / 12) - 1;
  const months = Math.round(years * 12);
  return start * (1 + rate) ** months + (rate === 0 ? monthly * months : monthly * (((1 + rate) ** months - 1) / rate));
}

export type Fall = { size: number; from: string; to: string; back: string | null };
/** The biggest drop from a high point, and when it was made back. `size` is negative. */
export function worstFall(points: Point[]): Fall | null {
  let top = points[0];
  let worst: { size: number; top: Point; low: Point } | null = null;
  for (const p of points) {
    if (!top || p.value >= top.value) { top = p; continue; }
    const size = p.value / top.value - 1;
    if (!worst || size < worst.size) worst = { size, top, low: p };
  }
  if (!worst) return null;
  const { size, top: high, low } = worst;
  return { size, from: high.date, to: low.date, back: points.find((p) => p.date > low.date && p.value >= high.value)?.date ?? null };
}
