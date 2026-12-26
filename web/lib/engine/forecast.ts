import { type Assumptions, type Case, type Inputs, project, type Setup } from "./valuation";

/** What a share could be worth in 5 or 10 years, and the return from today's price. Estimates only. */
export type Outlook = Assumptions & { multiple: number };
export type Point = { year: number; price: number; yearly: number };

/** What buyers pay now for each 1 of operating profit after tax, counting debt and cash. */
export function multipleNow(i: Inputs): number | null {
  const profit = i.revenue * i.margin * (1 - i.tax);
  const value = (i.price * i.shares) / i.rate + i.debt - i.cash;
  return profit > 0 && value > 0 ? value / profit : null;
}

/** A middling price for profits. Starting points move halfway there, because very high or low prices rarely last. */
export const MIDDLE = 18;

export function outlooks({ inputs, cases }: Setup): Record<Case, Outlook> {
  const now = multipleNow(inputs);
  const middle = Math.min(28, Math.max(8, now === null ? MIDDLE : (now + MIDDLE) / 2));
  const make = (c: Case, factor: number): Outlook => ({ ...cases[c], years: 10, multiple: Math.round(middle * factor * 2) / 2 });
  return { bear: make("bear", 0.75), base: make("base", 1), bull: make("bull", 1.2) };
}

/** Year 0 is today's price. Cash the company makes is counted, but not assumed to grow. */
export function outlook(i: Inputs, o: Outlook): Point[] {
  let made = 0;
  return [{ year: 0, price: i.price, yearly: 0 }, ...project(i, o).map((f) => {
    made += f.cash;
    const value = Math.max(0, Math.max(0, f.profit) * o.multiple + i.cash - i.debt + made);
    const price = (value * i.rate) / (i.shares * (1 + o.dilution) ** Math.min(f.year, 5));
    return { year: f.year, price, yearly: (price / i.price) ** (1 / f.year) - 1 };
  })];
}
