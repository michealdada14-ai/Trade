import "server-only";
import type { DataProvider } from "./types";
import { confirmNumber, filedYears, notices as filed } from "./sec";
import { extend } from "./sec-parse";
import { allSplits, yahoo } from "./yahoo";

/** Adds official filings to US-listed companies. If they can't be reached, the recent years still load without them. */
async function financials(ticker: string) {
  const recent = await yahoo.financials(ticker);
  const currency = recent.at(-1)?.origin.currency;
  if (!currency || ticker.includes(".")) return recent; // a dot means a market outside the US
  try {
    const number = await confirmNumber(ticker, (await yahoo.details(ticker)).filer ?? null);
    return number ? extend(recent, await filedYears(number, currency, await allSplits(ticker))) : recent;
  } catch (error) {
    console.error("Official filings failed:", ticker, error instanceof Error ? error.message : "unknown");
    return recent;
  }
}

async function notices(ticker: string) {
  if (ticker.includes(".")) return "none" as const;
  const number = await confirmNumber(ticker, (await yahoo.details(ticker)).filer ?? null);
  return number ? filed(number) : ("none" as const);
}

/** The one place that chooses data services. Swap them here and nothing else needs to change. */
export const data: DataProvider = { ...yahoo, financials, notices };

/** Today's rate. */
export async function rate(from: string, to: string): Promise<number> {
  if (from === to) return 1;
  const value = (await data.exchange(from, to)).at(-1)?.value;
  if (!value) throw new Error(`No exchange rate from ${from} to ${to}`);
  return value;
}
