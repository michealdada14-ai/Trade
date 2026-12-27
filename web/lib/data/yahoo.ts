import "server-only";
import { unstable_cache } from "next/cache";
import { merge } from "../engine/find";
import type { DataProvider, Match, Screen } from "./types";
import { FUND_QUERY, parseFunds, parseLatest, ANNUAL, parseDetails, parseFinancials, newsName, parseNews, parseQuote, parseScreen, parseSearch, parseSplits, screenQuery, SOURCE } from "./yahoo-parse";
import { once } from "./direct";

/** Free and unofficial, so it can be slow, wrong or briefly unavailable. Replies are saved to keep requests low. */
const HOST = "https://query1.finance.yahoo.com";
const BROWSER = { "user-agent": "Mozilla/5.0" };
const MINUTE = 60;

class Refused extends Error {}

async function get(path: string, params: Record<string, string>, headers: Record<string, string> = BROWSER, body?: unknown): Promise<unknown> {
  const send = body === undefined ? { headers } : { method: "POST", headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(body) };
  const response = await fetch(`${HOST}${path}?${new URLSearchParams(params)}`, { ...send, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (response.status === 404) return null;
  if (response.status === 401) throw new Refused("Yahoo Finance refused the token");
  if (!response.ok) throw new Error(`Yahoo Finance replied ${response.status}`);
  return response.json();
}

async function again<T>(run: () => Promise<T>): Promise<T> {
  try { return await run(); } catch { return run(); }
}

/** Company details need a short-lived token, which Yahoo sometimes rejects at random. */
let token: Promise<{ cookie: string; crumb: string }> | undefined;
async function newToken() {
  const first = await fetch("https://fc.yahoo.com", { headers: BROWSER, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  const cookie = first.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const reply = await fetch(`${HOST}/v1/test/getcrumb`, { headers: { ...BROWSER, cookie }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  const crumb = await reply.text();
  if (!reply.ok || !crumb || crumb.length > 40) throw new Error("Yahoo Finance gave no token");
  return { cookie, crumb };
}

async function withToken(path: string, params: Record<string, string>, body?: unknown): Promise<unknown> {
  for (let attempt = 1; ; attempt++) {
    let used: typeof token;
    try {
      const { cookie, crumb } = await (used = token ??= newToken());
      return await get(path, { ...params, crumb }, { ...BROWSER, cookie }, body);
    } catch (error) {
      if (token === used) token = undefined; // another request may already have a newer one
      if (attempt === 7) throw error;
      await new Promise((done) => setTimeout(done, attempt * 100));
    }
  }
}

/** The time is part of the key, so an old reply is never shown past its limit. */
function saved<A extends string[], T>(name: string, minutes: number, run: (...args: A) => Promise<T>) {
  return (...args: A): Promise<T> => {
    const direct = once(JSON.stringify([name, ...args]), () => run(...args));
    if (direct) return direct;
    const seconds = minutes * MINUTE;
    const slot = String(Math.floor(Date.now() / 1000 / seconds));
    return unstable_cache(() => run(...args), ["yahoo-8", name, slot, ...args], { revalidate: seconds })();
  };
}

const quote = saved("quote", 15, async (ticker) => parseQuote(await again(() => get(`/v8/finance/chart/${encodeURIComponent(ticker)}`, { range: "5y", interval: "1d", events: "div|split" }))));

const details = saved("details", 6 * 60, async (ticker) => {
  const price = (await quote(ticker))?.price.value ?? 0;
  const modules = "assetProfile,summaryDetail,defaultKeyStatistics,financialData,price,earningsTrend,topHoldings,secFilings,calendarEvents";
  return parseDetails(await withToken(`/v10/finance/quoteSummary/${encodeURIComponent(ticker)}`, { modules }), price);
});

const financials = saved("financials", 12 * 60, async (ticker) => {
  const json = await again(() => get(`/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(ticker)}`, {
    symbol: ticker, type: ANNUAL.map((a) => `annual${a}`).join(","), period1: "946684800", period2: String(Math.floor(Date.now() / 1000)),
  }));
  const shares = await details(ticker).then((d) => d.snapshot?.shares ?? null, () => null);
  return parseFinancials(json, shares);
});

const screen = saved("screen", 6 * 60, async (text) => parseScreen(await withToken("/v1/finance/screener", { lang: "en-US", region: "US" }, {
  size: 100, offset: 0, sortField: "intradaymarketcap", sortType: "DESC", quoteType: "EQUITY", query: screenQuery(JSON.parse(text) as Screen), userId: "", userIdType: "guid",
})));

/** Every company in one market that's profitable and not wildly priced or indebted. The background search scores them one by one. */
const LOOSE: Omit<Screen, "market"> = { minSize: 1e8, minReturn: 10, minGrowth: 3, minMargin: 5, maxDebt: 150, maxPE: 30 };
async function pages<T>(quoteType: string, sortField: string, query: unknown, parse: (json: unknown) => { total: number; found: T[] }): Promise<T[]> {
  const found: T[] = [];
  for (let offset = 0; offset < 2500; offset += 250) {
    const page = parse(await withToken("/v1/finance/screener", { lang: "en-US", region: "US" }, { size: 250, offset, sortField, sortType: "DESC", quoteType, query, userId: "", userIdType: "guid" }));
    found.push(...page.found);
    if (offset + 250 >= page.total) break;
  }
  return found;
}

const RESULTS = ["TotalRevenue", "OperatingRevenue", "NetIncome", "OperatingCashFlow", "OrdinarySharesNumber"];
const latest = saved("latest", 3 * 60, async (ticker) => {
  const series = await Promise.all(["quarterly", "trailing", "annual"].map((prefix) => again(() => get(`/ws/fundamentals-timeseries/v1/finance/timeseries/${encodeURIComponent(ticker)}`, {
    symbol: ticker, type: RESULTS.map((r) => prefix + r).join(","), period1: "1600000000", period2: String(Math.floor(Date.now() / 1000)),
  }))));
  return parseLatest(series, await withToken(`/v10/finance/quoteSummary/${encodeURIComponent(ticker)}`, { modules: "incomeStatementHistoryQuarterly,earningsHistory" }));
});

/** Every split since the share was listed, needed to compare old share counts with today's. */
export const allSplits = saved("splits", 24 * 60, async (ticker) => parseSplits(await again(() => get(`/v8/finance/chart/${encodeURIComponent(ticker)}`, { period1: "0", period2: String(Math.floor(Date.now() / 1000)), interval: "3mo", events: "split" }))));

/** One page of every company listed in London, largest first. Yahoo's own search misses names with an "&", so these are searched here. */
const PAGE = 250;
const london = saved("london", 24 * 60, async (page) => {
  const { total, found } = parseScreen(await withToken("/v1/finance/screener", { lang: "en-US", region: "US" }, {
    size: PAGE, offset: Number(page) * PAGE, sortField: "intradaymarketcap", sortType: "DESC", quoteType: "EQUITY", query: screenQuery({ market: "UK" }), userId: "", userIdType: "guid",
  }));
  return { total, found: found.map(({ ticker, name, exchange }): Match => ({ ticker, name, exchange, kind: "Company" })) };
});
async function londonList(): Promise<Match[]> {
  const first = await london("0");
  const rest = await Promise.all(Array.from({ length: Math.ceil(first.total / PAGE) - 1 }, (_, i) => london(String(i + 1)).then((p) => p.found, () => [])));
  return [first.found, ...rest].flat();
}

/** Listings of one share or fund, by its international ID (ISIN). */
export const byId = saved("id", 24 * 60, async (id) => parseSearch(await again(() => get("/v1/finance/search", { q: id, quotesCount: "12", newsCount: "0" }))));
const ask = saved("search", 60, async (q) => parseSearch(await again(() => get("/v1/finance/search", { q, quotesCount: "12", newsCount: "0" }))));
/** Searches the whole text, then each word if that finds nothing, because Yahoo can't handle a ticker and a name together. */
async function search(text: string): Promise<Match[]> {
  const plain = text.replace(/&/g, " ").replace(/\s+/g, " ").trim();
  const [listed, whole] = await Promise.all([londonList().catch(() => []), plain ? ask(plain) : []]);
  const parts = plain.split(" ").filter((w) => w.length > 2).slice(0, 4);
  const found = whole.length || parts.length < 2 ? whole : (await Promise.all(parts.map((w) => ask(w).catch(() => [])))).flat();
  return merge(text, listed, found);
}

export const yahoo: Omit<DataProvider, "notices"> = {
  name: SOURCE,
  quote, details, financials, search, latest,
  candidates: async (market) => (await pages("EQUITY", "intradaymarketcap", screenQuery({ market, ...LOOSE }), parseScreen)).map((f) => f.ticker),
  funds: () => pages("ETF", "fundnetassets", FUND_QUERY, parseFunds),
  screen: (s) => screen(JSON.stringify(s)),
  news: saved("news-2", 60, async (ticker, name) => parseNews(await again(() => get("/v1/finance/search", { q: newsName(ticker, name) ?? ticker, quotesCount: "0", newsCount: "50" })), ticker, name)),
  exchange: saved("exchange", 60, async (from, to) => {
    const json = await again(() => get(`/v8/finance/chart/${from}${to}=X`, { range: "5y", interval: "1d" }));
    const rates = parseRates(json);
    if (!rates.length) throw new Error(`No exchange rate from ${from} to ${to}`);
    return rates;
  }),
};

function parseRates(json: unknown) {
  type Chart = { chart?: { result?: { timestamp?: number[]; indicators?: { quote?: { close?: (number | null)[] }[] } }[] } };
  const result = (json as Chart | null)?.chart?.result?.[0];
  const closes = result?.indicators?.quote?.[0]?.close ?? [];
  return (result?.timestamp ?? []).flatMap((t, i) => { const value = closes[i]; return value ? [{ date: new Date(t * 1000).toISOString().slice(0, 10), value }] : []; });
}
