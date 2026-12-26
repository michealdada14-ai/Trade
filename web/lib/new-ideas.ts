import "server-only";
import { data } from "./data";
import type { Found, Screen } from "./data/types";
import { loadReport, type Report } from "./report";

/** Profitable, growing companies without heavy debt or a high price. Their full scores are then worked out one by one. */
const RULES: Omit<Screen, "market"> = { minReturn: 15, minGrowth: 5, minMargin: 8, maxDebt: 100, maxPE: 25 };
const EACH = 7;

/** Runs a few at a time, so the free data service isn't flooded. */
export async function inTurns<T, R>(list: T[], atOnce: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < list.length; i += atOnce) results.push(...(await Promise.all(list.slice(i, i + atOnce).map(run))));
  return results;
}

export async function newIdeas(owned: string[], small: boolean): Promise<{ reports: Report[]; tried: number }> {
  const size: Partial<Screen> = small ? { minSize: 1e8, maxSize: 2e9 } : { minSize: 2e9 };
  const pick = ({ found }: { found: Found[] }) => found.filter((f) => !owned.includes(f.ticker) && ["USD", "GBP"].includes(f.currency)).slice(0, EACH);
  const lists = await Promise.all((["UK", "US"] as const).map((market) => data.screen({ market, ...RULES, ...size }).then(pick)));
  const names = new Set<string>();
  const tickers = lists.flat().filter((f) => !names.has(f.name) && names.add(f.name)).map((f) => f.ticker);
  const reports = await inTurns(tickers, 5, (t) => loadReport(t).catch(() => null));
  return { tried: tickers.length, reports: reports.filter((r) => r !== null).filter((r) => (r.quality.total ?? 0) >= 55).sort((a, b) => (b.attractiveness.total ?? 0) - (a.attractiveness.total ?? 0)) };
}
