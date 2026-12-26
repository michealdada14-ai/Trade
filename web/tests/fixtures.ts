import { type Company, type FinancialYear, type Line, LINES } from "@/lib/data/types";

const origin = { currency: "USD", period: "", source: "", updated: "2025-12-31", kind: "reported" as const };
export const year = (n: number, over: Partial<Record<Line, number | null>>): FinancialYear =>
  ({ label: `FY${n}`, end: `${n}-12-31`, origin, lines: { ...(Object.fromEntries(LINES.map((l) => [l, null])) as Record<Line, number | null>), ...over } });
export const company = (over: Partial<Company> = {}): Company => ({
  ticker: "T", name: "T", kind: "Company", exchange: "", price: { ...origin, value: 20, kind: "market" }, dayChange: 0, history: [], dividends: [], splits: [], fund: null,
  profile: { sector: "Technology", industry: "Semiconductors", country: null, employees: null, description: null },
  quotedIn: "USD", snapshot: { currency: "USD", origin, marketCap: 2000, shares: 100, revenue: 1000, netIncome: 100, ebitda: 200, cash: 100, debt: 300, recentGrowth: 0.1, expected: { revenueGrowth: 0.1, earningsGrowth: 0.2, forwardPE: 16 } }, ...over,
});
/** A healthy company growing 10% a year. */
export const YEARS = [2022, 2023, 2024, 2025].map((n, i) => year(n, { revenue: 700 * 1.1 ** i, operatingIncome: 140 * 1.1 ** i, grossProfit: 350 * 1.1 ** i, interest: 5, tax: 35 * 1.1 ** i, netIncome: 105 * 1.1 ** i, eps: 1.05 * 1.1 ** i, dilutedShares: 100, freeCashFlow: 80, equity: 500, debt: 300, cash: 100, currentAssets: 300, currentLiabilities: 200, stockPay: 10 }));
