import type { FinancialYear, Line } from "@/lib/data/types";
import type { Unit } from "@/lib/format";

/** Every measure on the health pages. Plain arithmetic on reported figures, with no AI and no hidden adjustments. */
export const SPANS = [1, 3, 5, 10] as const;
export type Span = (typeof SPANS)[number];
export type Trend = "Growing faster" | "Growing slower" | "Improving" | "Deteriorating" | "Steady" | "Not enough data";
/** Why there's no number: too little history, or growth from or to a loss, which has no meaning. */
export type Gap = "missing" | "loss";
export type Reading = { value: number } | { value: null; gap: Gap };
export type Group = "Growth" | "Profitability" | "Strength" | "Shareholders";

export type Metric = {
  key: string; name: string; group: Group; explain: string; formula: string; unit: Unit;
  /** For growth measures these are yearly growth rates. For the rest, the value that many years ago. */
  spans: Record<Span, Reading>;
  spansAreGrowth: boolean;
  latest: number | null;
  history: { label: string; value: number | null }[];
  trend: Trend;
};

type Pick = (y: FinancialYear) => number | null;
type Spec = { key: string; name: string; group: Group; explain: string; formula: string; unit: "money" | "perShare" | "percent" | "times" | "count"; pick: Pick; lowerIsBetter?: boolean; notForBanks?: boolean };

const line = (key: Line): Pick => (y) => y.lines[key];
/** Undefined when the bottom number is zero or negative, because the result would mislead. */
const over = (top: Pick, bottom: Pick): Pick => (y) => {
  const [a, b] = [top(y), bottom(y)];
  return a === null || b === null || b <= 0 ? null : a / b;
};

/** Only meaningful when there's a profit to pay the interest from. */
const interestCover: Pick = (y) => {
  const cover = over(line("operatingIncome"), line("interest"))(y);
  return cover !== null && cover > 0 ? cover : null;
};

/** Tax actually paid, or 25% in years without a profit to tax. */
const afterTax: Pick = (y) => {
  const { operatingIncome, interest, tax } = y.lines;
  if (operatingIncome === null) return null;
  const profit = operatingIncome - (interest ?? 0);
  return operatingIncome * (1 - (tax !== null && profit > 0 ? tax / profit : 0.25));
};
const invested: Pick = ({ lines: { debt, equity } }) => (debt === null || equity === null ? null : debt + equity);

const SPECS: Spec[] = [
  { key: "revenue", name: "Revenue", group: "Growth", explain: "Everything the company sold.", formula: "Reported sales", unit: "money", pick: line("revenue") },
  { key: "netIncome", name: "Net income", group: "Growth", explain: "Profit after every cost, including tax.", formula: "Reported profit after tax", unit: "money", pick: line("netIncome") },
  { key: "eps", name: "Earnings per share", group: "Growth", explain: "Profit for each share, so it accounts for new shares being issued.", formula: "Net income ÷ diluted shares", unit: "perShare", pick: line("eps") },
  { key: "freeCashFlow", name: "Free cash flow", group: "Growth", explain: "Cash left after running the business and investing in it.", formula: "Operating cash flow − capital spending", unit: "money", pick: line("freeCashFlow"), notForBanks: true },
  { key: "grossMargin", name: "Gross margin", group: "Profitability", explain: "What's left of each sale after making the product. High and steady suggests customers will pay its prices.", formula: "Gross profit ÷ revenue", unit: "percent", pick: over(line("grossProfit"), line("revenue")), notForBanks: true },
  { key: "operatingMargin", name: "Operating margin", group: "Profitability", explain: "How much of each £100 of sales is left after running costs, before interest and tax. 20% means £20.", formula: "Operating income ÷ revenue", unit: "percent", pick: over(line("operatingIncome"), line("revenue")) },
  { key: "netMargin", name: "Net margin", group: "Profitability", explain: "What's left of each sale after everything.", formula: "Net income ÷ revenue", unit: "percent", pick: over(line("netIncome"), line("revenue")) },
  { key: "roe", name: "Return on equity", group: "Profitability", explain: "Yearly profit on every £100 of shareholders' money. Heavy debt can make it look better than it is.", formula: "Net income ÷ shareholders' equity", unit: "percent", pick: over(line("netIncome"), line("equity")) },
  { key: "roic", name: "Return on invested capital", group: "Profitability", explain: "Yearly profit on every £100 put into the business, including borrowed money. Above about 10% is usually good.", formula: "Operating income after tax ÷ (debt + equity)", unit: "percent", pick: over(afterTax, invested), notForBanks: true },
  { key: "debtToEquity", name: "Debt to equity", group: "Strength", explain: "What it borrowed compared with shareholders' money. 0.5x means 50p for every £1. Lower is safer.", formula: "Total debt ÷ shareholders' equity", unit: "times", pick: over(line("debt"), line("equity")), lowerIsBetter: true, notForBanks: true },
  { key: "interestCover", name: "Interest cover", group: "Strength", explain: "How many times profit could pay the interest bill. Below 3 is a warning sign.", formula: "Operating income ÷ interest", unit: "times", pick: interestCover, notForBanks: true },
  { key: "currentRatio", name: "Current ratio", group: "Strength", explain: "Cash and money due soon, against bills to pay within a year. 1.5x means £1.50 for every £1 of bills. Below 1 is normal for supermarkets, less so elsewhere.", formula: "Current assets ÷ current liabilities", unit: "times", pick: over(line("currentAssets"), line("currentLiabilities")), notForBanks: true },
  { key: "cash", name: "Cash reserves", group: "Strength", explain: "Cash and investments that can be sold quickly.", formula: "Reported cash and short-term investments", unit: "money", pick: line("cash"), notForBanks: true },
  { key: "dividendPerShare", name: "Dividend per share", group: "Shareholders", explain: "Cash paid out for each share over the year.", formula: "Dividends paid ÷ diluted shares", unit: "perShare", pick: line("dividendPerShare") },
  { key: "payout", name: "Payout ratio", group: "Shareholders", explain: "How much of the profit goes on dividends. Above about 80% leaves little room for a bad year.", formula: "Dividends paid ÷ net income", unit: "percent", pick: over(line("dividendsPaid"), line("netIncome")), lowerIsBetter: true },
  { key: "shares", name: "Share count", group: "Shareholders", explain: "More shares means each one owns less of the company.", formula: "Reported diluted shares", unit: "count", pick: line("dilutedShares"), lowerIsBetter: true },
];

/** Banks and insurers borrow and lend for a living, so several measures would mislead. */
export const isBank = (industry: string | null, years: FinancialYear[]) => /^(Banks|Insurance)/.test(industry ?? "") || holdsDeposits(years);
/** Some companies filed under technology or payments, such as Wise, also hold customers' money. Their cash and cash flow aren't really theirs, and their size against sales gives it away. */
export function holdsDeposits(years: FinancialYear[]): boolean {
  const l = years.at(-1)?.lines;
  return Boolean(l?.revenue && l.revenue > 0 && l.totalAssets && l.totalLiabilities && l.totalAssets > 4 * l.revenue && l.totalLiabilities > 0.85 * l.totalAssets);
}

/** Average yearly growth between two values. */
export function yearlyGrowth(from: number | null | undefined, to: number | null | undefined, years: number): Reading {
  if (from == null || to == null || years <= 0) return { value: null, gap: "missing" };
  if (from <= 0 || to <= 0) return { value: null, gap: "loss" };
  return { value: (to / from) ** (1 / years) - 1 };
}

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/** The latest value against the average of the three years before it. Moves of 5% or less count as steady. */
export function levelTrend(values: (number | null)[], lowerIsBetter = false): Trend {
  const now = values.at(-1);
  const before = values.slice(-4, -1).filter((v) => v !== null);
  if (now == null || before.length < 2) return "Not enough data";
  const usual = mean(before);
  const change = now - usual;
  if (Math.abs(change) <= Math.abs(usual) * 0.05) return "Steady";
  return change > 0 !== lowerIsBetter ? "Improving" : "Deteriorating";
}

/**
 * Growth over the last three years against the three before. With a shorter history, the last year against the years before it.
 * A gap of 1 percentage point or less counts as steady.
 * Slower growth is still growth, so only an actual fall counts as deteriorating.
 */
export function growthTrend(values: (number | null)[]): Trend {
  const n = values.length - 1;
  const long = n >= 6 && values[n - 6] != null;
  const recent = long ? yearlyGrowth(values[n - 3], values[n], 3) : yearlyGrowth(values[n - 1], values[n], 1);
  const earlier = long ? yearlyGrowth(values[n - 6], values[n - 3], 3) : yearlyGrowth(values[n - 3], values[n - 1], 2);
  if (recent.value === null || earlier.value === null) {
    const loss = values.slice(-4).some((v) => v !== null && v <= 0);
    return loss ? levelTrend(values) : "Not enough data";
  }
  if (recent.value < 0) return "Deteriorating";
  const change = recent.value - earlier.value;
  return Math.abs(change) <= 0.01 ? "Steady" : change > 0 ? "Growing faster" : "Growing slower";
}

export function metrics(years: FinancialYear[], industry: string | null): Metric[] {
  const currency = years.at(-1)?.origin.currency ?? "GBP";
  return SPECS.filter((s) => !(s.notForBanks && isBank(industry, years))).map((s) => {
    const values = years.map(s.pick);
    const n = values.length - 1;
    const growth = s.group === "Growth";
    const reading = (span: Span): Reading => {
      if (growth) return yearlyGrowth(values[n - span], values[n], span);
      const then = values[n - span];
      return then == null ? { value: null, gap: "missing" } : { value: then };
    };
    return {
      key: s.key, name: s.name, group: s.group, explain: s.explain, formula: s.formula,
      unit: s.unit === "money" || s.unit === "perShare" ? { kind: s.unit, currency } : { kind: s.unit },
      spans: { 1: reading(1), 3: reading(3), 5: reading(5), 10: reading(10) }, spansAreGrowth: growth,
      latest: values[n] ?? null, history: years.map((y, i) => ({ label: y.label, value: values[i] ?? null })),
      trend: growth ? growthTrend(values) : s.key === "dividendPerShare" && !values.some((v) => v) ? "Not enough data" : levelTrend(values, s.lowerIsBetter),
    };
  });
}

/** Years in a row, up to the latest, that the dividend went up. */
export function dividendStreak(years: FinancialYear[]): number {
  let streak = 0;
  for (let i = years.length - 1; i > 0; i--) {
    const [now, before] = [years[i]?.lines.dividendPerShare, years[i - 1]?.lines.dividendPerShare];
    if (now == null || before == null || now <= before) break;
    streak++;
  }
  return streak;
}
