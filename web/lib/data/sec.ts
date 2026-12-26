import "server-only";
import { unstable_cache } from "next/cache";
import { type Filed, parseFacts } from "./sec-parse";
import type { Split } from "./types";

/** The US regulator's free, official data service. It asks automated visitors to say what they are. */
const HOST = "https://data.sec.gov";
const HEADERS = { "user-agent": "Longview private research site" };
const HOUR = 3600;

async function get(path: string): Promise<unknown> {
  const response = await fetch(`${HOST}${path}`, { headers: HEADERS, cache: "no-store", signal: AbortSignal.timeout(8_000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`The SEC replied ${response.status}`);
  return response.json();
}

/** Yahoo doesn't list filings for these. */
const KNOWN: Record<string, string> = { GOOGL: "1652044", "BRK-B": "1067983", "BRK-A": "1067983" };

/** The company's filing number, only once the SEC confirms it belongs to this ticker. */
export const confirmNumber = (ticker: string, suggested: string | null) => unstable_cache(async () => {
  const number = (KNOWN[ticker] ?? suggested)?.padStart(10, "0");
  if (!number) return null;
  const record = (await get(`/submissions/CIK${number}.json`)) as { tickers?: string[] } | null;
  return record?.tickers?.includes(ticker) ? number : null;
}, ["sec-number-1", ticker, suggested ?? ""], { revalidate: 7 * 24 * HOUR })();

export const filedYears = (number: string, currency: string, splits: Split[]): Promise<Filed[]> =>
  unstable_cache(async () => parseFacts(await get(`/api/xbrl/companyfacts/CIK${number}.json`), currency, splits), ["sec-years-1", number, currency, JSON.stringify(splits)], { revalidate: 24 * HOUR })();
