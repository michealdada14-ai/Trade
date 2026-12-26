/** Every financial figure carries where it came from, so estimates can never pass as reported results. */
export type Figure = {
  value: number;
  currency: string | null; // null for ratios and percentages
  period: string;          // e.g. "FY2025" or "At close, 24 Dec 2026"
  source: string;
  updated: string;         // ISO date
  kind: "reported" | "estimated" | "sample";
};

export type Market = "US" | "UK";
export type Company = {
  ticker: string; name: string; market: Market; sector: string; summary: string; price: Figure; dayChange: Figure;
};
export type Segment = { name: string; share: number; note: string };
export type Profile = { makesMoney: string; dependsOn: string; segments: Segment[]; origin: Origin };

/** Where a set of figures came from. One yearly report has one origin, shared by every line in it. */
export type Origin = Omit<Figure, "value">;

export const LINES = [
  "revenue", "costOfSales", "grossProfit", "operatingCosts", "operatingIncome", "interest", "tax", "netIncome", "dilutedShares", "eps",
  "cash", "currentAssets", "totalAssets", "currentLiabilities", "debt", "totalLiabilities", "equity",
  "operatingCashFlow", "capex", "freeCashFlow", "stockPay", "dividendsPaid", "buybacks", "sharesIssued", "dividendPerShare",
] as const;
export type Line = (typeof LINES)[number];
/** null means the company doesn't report it, which is never the same as zero. */
export type FinancialYear = { label: string; end: string; origin: Origin; lines: Record<Line, number | null> };
export type Point = { date: string; value: number };
export type Holding = { ticker: string; name: string; kind: "Company" | "Fund"; sector: string; value: Figure; cost: Figure };
export type Story = { title: string; date: string; source: string; ticker: string; why: string };
export type PortfolioView = { holdings: Holding[]; history: { date: string; portfolio: number; benchmark: number }[] };

/** Any data service, free or paid, only has to provide these. Pages never talk to a service directly. */
export interface DataProvider {
  readonly name: string;
  readonly isSample: boolean;
  companies(): Promise<Company[]>;
  company(ticker: string): Promise<Company | null>;
  profile(ticker: string): Promise<Profile | null>;
  prices(ticker: string): Promise<Point[]>;
  /** Yearly accounts, oldest first. */
  financials(ticker: string): Promise<FinancialYear[]>;
  portfolio(): Promise<PortfolioView>;
  watchlist(): Promise<Company[]>;
  news(ticker?: string): Promise<Story[]>;
}
