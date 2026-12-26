import type { Company, FinancialYear, Point } from "@/lib/data/types";
import { isBank } from "./metrics";

/** The valuation engine. Runs in the browser too, so results change as you move the sliders. No AI anywhere. */
export type Assumptions = {
  growth: number;    // sales growth a year for the first five years, then easing towards `terminal`
  margin: number;    // operating margin reached by year five
  discount: number;  // the yearly return you want
  terminal: number;  // growth for ever after the forecast ends
  dilution: number;  // new shares a year for the first five years
  years: number;
};
export type Case = "bear" | "base" | "bull";

/** Accounts are in their own currency. `rate` turns them into the currency of the share price. */
export type Inputs = {
  price: number; currency: string; /* how prices are shown, so "GBX" for pence */ rate: number; shares: number;
  revenue: number; margin: number; tax: number; conversion: number; cash: number; debt: number;
};
export type Blocked = "fund" | "bank" | "property" | "missing";

export const WHY_NOT: Record<Blocked, string> = {
  fund: "A fund holds many companies, so it has no fair value of its own.",
  bank: "Banks, insurers and companies that hold customers' money need a different method, because their cash flows are mostly other people's money. The price ratios below still help, especially price to book and P/E.",
  property: "Property companies need a different method, based on what their buildings are worth. The price ratios below still help.",
  missing: "There isn't enough data to estimate a fair value for this company.",
};

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
/** The middle value, so one unusual year can't distort the starting point. */
const median = (values: number[]) => { const s = [...values].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? (s[m] ?? 0) : ((s[m - 1] ?? 0) + (s[m] ?? 0)) / 2; };
const known = (values: (number | null | undefined)[]) => values.filter((v): v is number => v != null && Number.isFinite(v));

export function growthAt(a: Assumptions, year: number): number {
  if (year <= 5) return a.growth;
  return a.growth + (a.terminal - a.growth) * ((year - 5) / (a.years - 5));
}

export type YearFlow = { year: number; revenue: number; profit: number; cash: number };

export function project(i: Inputs, a: Assumptions): YearFlow[] {
  let revenue = i.revenue;
  return Array.from({ length: a.years }, (_, n) => {
    const year = n + 1;
    revenue *= 1 + growthAt(a, year);
    const profit = revenue * (i.margin + (a.margin - i.margin) * Math.min(1, year / 5)) * (1 - i.tax);
    return { year, revenue, profit, cash: profit > 0 ? profit * i.conversion : profit };
  });
}

/** What one share is worth today, in the share price's currency: future cash, discounted, plus cash held, less debt. */
export function fairValue(i: Inputs, a: Assumptions): number {
  if (a.discount <= a.terminal) return NaN;
  const flows = project(i, a);
  const present = flows.reduce((sum, f) => sum + f.cash / (1 + a.discount) ** f.year, 0);
  const after = ((flows.at(-1)?.cash ?? 0) * (1 + a.terminal)) / (a.discount - a.terminal) / (1 + a.discount) ** a.years;
  return ((present + after + i.cash - i.debt) * i.rate) / (i.shares * (1 + a.dilution) ** 5);
}

/** The sales growth today's price already assumes, with everything else unchanged. */
export function impliedGrowth(i: Inputs, a: Assumptions): number | null {
  let [low, high] = [-0.3, 0.8];
  const at = (growth: number) => fairValue(i, { ...a, growth });
  if (!(at(low) < i.price && at(high) > i.price)) return null;
  for (let n = 0; n < 50; n++) { const middle = (low + high) / 2; if (at(middle) < i.price) low = middle; else high = middle; }
  return (low + high) / 2;
}

/** Fast growth rarely lasts, so anything above 8% counts for less, and the largest companies have a lower limit. */
export function cautiousGrowth(rates: number[], revenueInDollars: number): number {
  if (!rates.length) return 0.03;
  const raw = mean(rates.map((r) => clamp(r, -0.2, 0.6)));
  const cap = revenueInDollars > 100e9 ? 0.15 : revenueInDollars > 10e9 ? 0.2 : 0.25;
  return clamp(raw > 0.08 ? 0.08 + (raw - 0.08) * 0.4 : raw, -0.05, cap);
}

export type Setup = { inputs: Inputs; cases: Record<Case, Assumptions>; profitable: boolean };

/** `rate` turns the accounts' currency into the share price's, and `dollars` turns it into US dollars. */
export function setUp(company: Company, years: FinancialYear[], rate: number, dollars: number): { blocked: Blocked } | { blocked: null; setup: Setup } {
  const { snapshot: s, profile } = company;
  if (company.kind === "Fund") return { blocked: "fund" };
  if (isBank(profile.industry, years)) return { blocked: "bank" };
  if (profile.sector === "Real Estate") return { blocked: "property" };
  const latest = years.at(-1)?.lines;
  const revenue = s?.revenue ?? latest?.revenue;
  if (!s?.shares || !revenue || revenue <= 0 || !latest || latest.operatingIncome === null) return { blocked: "missing" };

  const margins = known(years.map((y) => (y.lines.revenue && y.lines.operatingIncome !== null ? y.lines.operatingIncome / y.lines.revenue : null)));
  const now = margins.at(-1) ?? 0;
  const profitable = now > 0;
  const usual = profitable ? (now + mean(margins.filter((m) => m > 0))) / 2 : 0.05;
  const taxes = known(years.map(({ lines: l }) => { const before = (l.operatingIncome ?? 0) - (l.interest ?? 0); return l.tax !== null && before > 0 ? l.tax / before : null; }));
  const tax = clamp(taxes.length ? median(taxes) : 0.25, 0.15, 0.35);
  // Share-based pay is a real cost to shareholders, so it isn't counted as cash generated.
  const conversions = known(years.map(({ lines: l }) => {
    const profit = (l.operatingIncome ?? 0) * (1 - tax);
    return l.freeCashFlow !== null && profit > 0 ? (l.freeCashFlow + (l.interest ?? 0) * (1 - tax) - (l.stockPay ?? 0)) / profit : null;
  }));
  const conversion = clamp(conversions.length ? median(conversions) : 0.7, 0.4, 1);

  const first = years[0]?.lines.revenue;
  const span = years.length - 1;
  const past = first && first > 0 && latest.revenue && latest.revenue > 0 && span > 0 ? (latest.revenue / first) ** (1 / span) - 1 : null;
  const growth = cautiousGrowth(known([past, s.recentGrowth, s.expected.revenueGrowth]), revenue * dollars);
  const [startShares, endShares] = [years.at(-4)?.lines.dilutedShares ?? years[0]?.lines.dilutedShares, latest.dilutedShares];
  const gap = Math.min(3, span);
  const dilution = startShares && endShares && gap > 0 ? clamp((endShares / startShares) ** (1 / gap) - 1, 0, 0.1) : 0;

  const round = (value: number) => Math.round(value * 200) / 200; // to the nearest half a percent, matching the sliders
  const base: Assumptions = { growth: round(growth), margin: round(usual), discount: 0.1, terminal: 0.025, dilution: round(dilution), years: 10 };
  return {
    blocked: null,
    setup: {
      profitable,
      inputs: { price: company.price.value, currency: company.quotedIn, rate, shares: s.shares, revenue, margin: now, tax, conversion, cash: s.cash ?? latest.cash ?? 0, debt: s.debt ?? latest.debt ?? 0 },
      cases: {
        base,
        bear: { ...base, growth: round(growth > 0 ? growth * 0.4 : growth - 0.03), margin: round(usual * 0.75) },
        bull: { ...base, growth: round(growth > 0 ? growth * 1.4 : growth + 0.03), margin: round(Math.min(usual * 1.1, 0.7)) },
      },
    },
  };
}

export type View = "Looks undervalued" | "Around fair value" | "Looks overvalued";
/** The margin of safety this site asks for before calling a price cheap. */
export const SAFETY = 0.2;

export function judge(price: number, fair: number): { view: View; safety: number; buyBelow: number; tooGood: boolean } | null {
  if (!Number.isFinite(fair) || fair <= 0) return null;
  const safety = 1 - price / fair;
  return { safety, buyBelow: fair * (1 - SAFETY), view: safety >= SAFETY ? "Looks undervalued" : safety < -0.1 ? "Looks overvalued" : "Around fair value", tooGood: safety > 0.45 };
}

export type Ratio = { name: string; value: number | null; kind: "times" | "percent"; explain: string; note?: string };

export function ratios(company: Company, years: FinancialYear[], rate: number): Ratio[] {
  const s = company.snapshot;
  const latest = years.at(-1)?.lines;
  if (!s?.marketCap) return [];
  const cap = s.marketCap / rate; // in the accounts' currency, so everything below matches
  const over = (value: number | null | undefined, top = cap) => (value != null && value > 0 && top > 0 ? top / value : null);
  const bank = isBank(company.profile.industry, years);
  const pe = over(s.netIncome);
  const { earningsGrowth, forwardPE } = s.expected;
  const all: Ratio[] = [
    { name: "P/E", value: pe, kind: "times", explain: "What you pay for each £1 or $1 of the last year's profit. Lower is cheaper, but sometimes for a good reason.", note: pe === null ? "Loss-making" : undefined },
    { name: "Forward P/E", value: forwardPE !== null && forwardPE > 0 ? forwardPE : null, kind: "times", explain: "The same, using the profit analysts expect next year.", note: forwardPE !== null && forwardPE <= 0 ? "Loss expected" : undefined },
    { name: "PEG", value: pe !== null && earningsGrowth !== null && earningsGrowth > 0 ? pe / (earningsGrowth * 100) : null, kind: "times", explain: "Whether the P/E is fair for how fast profit should grow. Around 1 or less is cheap, if the growth happens." },
    { name: "Price to sales", value: over(s.revenue), kind: "times", explain: "What you pay for each £1 or $1 of sales. Useful when a company has no profit yet." },
    { name: "Price to book", value: over(latest?.equity), kind: "times", explain: "Price against what the company owns, less what it owes." },
  ];
  if (!bank) all.push(
    { name: "EV/EBITDA", value: s.cash !== null && s.debt !== null ? over(s.ebitda, cap + s.debt - s.cash) : null, kind: "times", explain: "The price of the whole company, including its debts, against its yearly earnings before some costs. Lower is cheaper." },
    { name: "Free cash flow yield", value: latest?.freeCashFlow != null ? latest.freeCashFlow / cap : null, kind: "percent", explain: "Cash made last financial year as a share of the price. Higher is cheaper." },
  );
  return all;
}

/** P/E at each financial year end. Uses today's exchange rate throughout, so foreign companies are approximate. */
export function pastPE(years: FinancialYear[], prices: Point[], rate: number): { label: string; value: number | null }[] {
  return years.map((y) => {
    const day = prices.filter((p) => p.date <= y.end).at(-1);
    const near = day && Date.parse(y.end) - Date.parse(day.date) < 10 * 86_400_000;
    return { label: y.label, value: near && y.lines.eps && y.lines.eps > 0 ? day.value / (y.lines.eps * rate) : null };
  });
}
