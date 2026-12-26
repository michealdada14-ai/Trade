import type { Company, DataProvider, Figure, Holding, Market, Point, Story } from "./types";

/** Invented companies, so nobody can mistake sample figures for real ones. */
const DATE = "2026-12-24";
const PERIOD = "At close, 24 Dec 2026";
const DAYS = 366 * 3;

type Seed = [ticker: string, name: string, market: Market, sector: string, price: number, yearlyGrowth: number, swing: number, summary: string];
const SEEDS: Seed[] = [
  ["HLXN", "Helixon Semiconductor", "US", "Technology", 212.4, 0.24, 0.022, "Designs power-efficient chips for data centres and cars."],
  ["ORBD", "Orbital Dynamics", "US", "Industrials", 9.84, -0.18, 0.038, "Builds small satellites. Loses money and issues new shares often."],
  ["CASC", "Cascade Software", "US", "Technology", 148.9, 0.15, 0.016, "Sells accounting software by subscription to mid-sized firms."],
  ["MERI", "Meridian Health", "US", "Healthcare", 87.15, 0.08, 0.012, "Makes diagnostic equipment for hospitals."],
  ["ALBN.L", "Albion Grocers", "UK", "Consumer Defensive", 4.62, 0.05, 0.009, "Runs supermarkets and convenience shops across Britain."],
  ["NRTH.L", "Northgate Energy", "UK", "Energy", 23.18, 0.06, 0.013, "Produces oil, gas and offshore wind power."],
  ["THMS.L", "Thames & Forth Bank", "UK", "Financial Services", 6.07, 0.07, 0.012, "A UK high street bank and mortgage lender."],
  ["KEST.L", "Kestrel Instruments", "UK", "Industrials", 31.5, 0.13, 0.014, "Makes precision sensors for factories."],
];

function random(seed: string): () => number {
  let h = [...seed].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A repeatable, made-up daily price history that ends exactly at `last`. */
export function series(seed: string, last: number, yearlyGrowth: number, swing: number, days = DAYS): Point[] {
  const next = random(seed);
  const steps = Array.from({ length: days }, () => Math.log(1 + yearlyGrowth) / 365 + (next() + next() + next() - 1.5) * swing);
  const points: Point[] = [];
  const end = Date.parse(DATE);
  let value = last;
  for (let i = 0; i < days; i++) {
    points.push({ date: new Date(end - i * 86_400_000).toISOString().slice(0, 10), value: Number(value.toFixed(4)) });
    value /= Math.exp(steps[i] ?? 0);
  }
  return points.reverse();
}

const figure = (value: number, currency: string | null): Figure =>
  ({ value, currency, period: PERIOD, source: "Sample data", updated: DATE, kind: "sample" });

const histories = new Map(SEEDS.map(([ticker, , , , price, growth, swing]) => [ticker, series(ticker, price, growth, swing)]));

const companies: Company[] = SEEDS.map(([ticker, name, market, sector, price, , , summary]) => {
  const before = histories.get(ticker)?.at(-2)?.value ?? price;
  return { ticker, name, market, sector, summary, price: figure(price, market === "UK" ? "GBP" : "USD"), dayChange: figure(price / before - 1, null) };
});

const HOLDINGS: [ticker: string, name: string, kind: Holding["kind"], sector: string, value: number, cost: number][] = [
  ["GLOB.L", "Global Index Fund", "Fund", "Diversified", 6420, 5100],
  ["CASC", "Cascade Software", "Company", "Technology", 1480, 1190],
  ["ORBD", "Orbital Dynamics", "Company", "Industrials", 890, 1610],
  ["ALBN.L", "Albion Grocers", "Company", "Consumer Defensive", 720, 655],
  ["HLXN", "Helixon Semiconductor", "Company", "Technology", 490, 380],
];

const NEWS: Story[] = [
  { title: "Orbital Dynamics to raise cash by selling new shares", date: "2026-12-23", source: "Sample Wire", ticker: "ORBD", why: "New shares shrink the slice each existing shareholder owns." },
  { title: "Helixon raises its forecast after strong data centre orders", date: "2026-12-22", source: "Sample Wire", ticker: "HLXN", why: "Higher sales help, but check how much growth the price already assumes." },
  { title: "Albion Grocers holds prices as rivals cut theirs", date: "2026-12-19", source: "Sample Times", ticker: "ALBN.L", why: "Supermarkets keep very little of each sale, so price wars hurt quickly." },
];

export const mockProvider: DataProvider = {
  name: "Sample data",
  isSample: true,
  companies: async () => companies,
  company: async (ticker) => companies.find((c) => c.ticker === ticker.toUpperCase()) ?? null,
  prices: async (ticker) => histories.get(ticker.toUpperCase()) ?? [],
  watchlist: async () => companies.filter((c) => ["KEST.L", "MERI", "HLXN", "NRTH.L"].includes(c.ticker)),
  news: async () => NEWS,
  portfolio: async () => {
    const holdings = HOLDINGS.map(([ticker, name, kind, sector, value, cost]): Holding =>
      ({ ticker, name, kind, sector, value: figure(value, "GBP"), cost: figure(cost, "GBP") }));
    const mine = series("portfolio", 10_000, 0.13, 0.009);
    const index = series("benchmark", 10_000, 0.12, 0.007);
    const total = HOLDINGS.reduce((sum, h) => sum + h[4], 0);
    return { holdings, history: mine.map((p, i) => ({ date: p.date, portfolio: (p.value / 10_000) * total, benchmark: index[i]?.value ?? 0 })) };
  },
};
