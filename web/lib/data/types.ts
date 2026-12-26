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
  prices(ticker: string): Promise<Point[]>;
  portfolio(): Promise<PortfolioView>;
  watchlist(): Promise<Company[]>;
  news(): Promise<Story[]>;
}
