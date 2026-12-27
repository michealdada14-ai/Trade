import type { Listing } from "@/lib/engine/search";
import type { Raw } from "@/lib/engine/latest";
import type { Happening } from "@/lib/engine/events";

/** Every financial figure carries where it came from, so estimates can never pass as reported results. */
export type Figure = {
  value: number;
  currency: string | null; // null for ratios and percentages
  period: string;          // e.g. "FY2025" or "24 Dec 2026"
  source: string;
  updated: string;         // ISO date
  kind: "reported" | "estimated" | "market";
};
/** Where a set of figures came from. One yearly report has one origin, shared by every line in it. */
export type Origin = Omit<Figure, "value">;

export type Match = { ticker: string; name: string; exchange: string; kind: Kind };
export type Kind = "Company" | "Fund";
export type Point = { date: string; value: number };
export type Dividend = { date: string; amount: number };
/** 2 means each share became two. Below 1, shares were merged, usually to prop up a falling price. */
export type Split = { date: string; ratio: number };

/** Prices are held in pounds, dollars and so on, never pence. `quotedIn` says how to show them: "GBX" for pence, otherwise the currency. */
export type Quote = { ticker: string; quotedIn: string; name: string; kind: Kind; exchange: string; price: Figure; dayChange: number | null; history: Point[]; dividends: Dividend[]; splits: Split[] };

export type Profile = { sector: string | null; industry: string | null; country: string | null; employees: number | null; description: string | null };

/** The most recent year of trading, in the currency of the accounts. */
export type Snapshot = {
  currency: string; origin: Origin;
  marketCap: number | null; // in the share price's currency
  shares: number | null; revenue: number | null; netIncome: number | null; ebitda: number | null; cash: number | null; debt: number | null;
  recentGrowth: number | null;
  /** Analysts' averages for next year. Always estimates. */
  expected: { revenueGrowth: number | null; earningsGrowth: number | null; forwardPE: number | null };
};
export type FundMix = { holdings: { ticker: string | null; name: string; share: number }[]; sectors: { name: string; share: number }[] };
export type Details = { profile: Profile; snapshot: Snapshot | null; fund: FundMix | null; filer?: string | null; results?: { date: string; estimate: boolean } | null }; // `filer` is its number with the US regulator, and `results` is when it next reports

/** `partial` means the price loaded but the details didn't, so ratios and fair values would be wrong or missing. */
export type Company = Quote & Details & { partial?: boolean };

export const LINES = [
  "revenue", "costOfSales", "grossProfit", "operatingCosts", "operatingIncome", "interest", "tax", "netIncome", "dilutedShares", "eps",
  "cash", "currentAssets", "totalAssets", "currentLiabilities", "debt", "totalLiabilities", "equity",
  "operatingCashFlow", "capex", "freeCashFlow", "stockPay", "dividendsPaid", "buybacks", "sharesIssued", "dividendPerShare",
] as const;
export type Line = (typeof LINES)[number];
/** `differs` lists figures that disagree with the official filing. It's missing if there was no filing to check. null in a line means the company doesn't report it, which is never the same as zero. */
export type FinancialYear = { label: string; end: string; origin: Origin; lines: Record<Line, number | null>; differs?: Line[] };

export type Story = { title: string; date: string; source: string; url: string; ticker: string; named?: boolean };

export const MARKETS = { US: "US", UK: "UK", both: "US and UK" } as const;
/** Percentages are plain numbers here, so 15 means 15%. Sizes are in the share's own currency. */
export type Screen = {
  market: keyof typeof MARKETS; sector?: string; industry?: string; minSize?: number; maxSize?: number;
  maxPE?: number; minYield?: number; minGrowth?: number; minReturn?: number; minMargin?: number; maxDebt?: number;
};
export type Found = { ticker: string; name: string; exchange: string; price: number; currency: string; quotedIn: string; size: number; pe: number | null; forwardPE: number | null; dividendYield: number | null; yearChange: number | null };

/** Any data service, free or paid, only has to provide these. Pages never talk to a service directly. */
export interface DataProvider {
  readonly name: string;
  search(text: string): Promise<Match[]>;
  /** Tickers of every company in one market that passes a first, loose filter. */
  candidates(market: "UK" | "US"): Promise<string[]>;
  /** Funds listed in London. */
  funds(): Promise<Listing[]>;
  /** Figures for single periods, to summarise the latest results. */
  latest(ticker: string): Promise<Raw>;
  /** null means there's no such ticker. A service failure throws instead, so the two are never confused. */
  quote(ticker: string): Promise<Quote | null>;
  details(ticker: string): Promise<Details>;
  /** Yearly accounts, oldest first. */
  financials(ticker: string): Promise<FinancialYear[]>;
  news(ticker: string, name: string): Promise<Story[]>;
  /** Official notices of big events. "none" when this company doesn't file them, which is different from having none to show. */
  notices(ticker: string): Promise<Happening[] | "none">;
  /** Largest first. `total` counts every match, not only the ones returned. */
  screen(screen: Screen): Promise<{ total: number; found: Found[] }>;
  /** How many of `to` one `from` buys, by day. */
  exchange(from: string, to: string): Promise<Point[]>;
}
