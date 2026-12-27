import { day } from "../format";
import type { Details, FinancialYear, Found, Kind, Line, Match, Quote, Screen, Split, Story } from "./types";
import type { Period, Raw } from "@/lib/engine/latest";
import type { Listing } from "@/lib/engine/search";

/** Turns Yahoo Finance's replies into this site's types. No network calls here, so every rule can be tested. */
export const SOURCE = "Yahoo Finance";

type Json = unknown;
const at = (value: Json, ...path: (string | number)[]): Json => path.reduce<Json>((v, key) => (v !== null && typeof v === "object" ? (v as Record<string | number, Json>)[key] : undefined), value);
const num = (value: Json): number | null => {
  const v = value !== null && typeof value === "object" ? at(value, "raw") : value;
  return typeof v === "number" && Number.isFinite(v) ? v : null;
};
const text = (value: Json): string | null => (typeof value === "string" && value.trim() ? value.trim() : null);
const list = (value: Json): Json[] => (Array.isArray(value) ? value : []);
const isoDay = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 10);

/** Some exchanges quote in hundredths: Yahoo writes pence as GBp. */
const MINOR: Record<string, string> = { GBp: "GBP", GBX: "GBP", ZAc: "ZAR", ILA: "ILS" };
export const major = (currency: string) => (MINOR[currency] ? { currency: MINOR[currency], divide: 100 } : { currency, divide: 1 });
export const quotedIn = (code: string) => (code === "GBp" || code === "GBX" ? "GBX" : major(code).currency);

const KINDS: Record<string, Kind> = { EQUITY: "Company", ETF: "Fund", MUTUALFUND: "Fund" };

const readSplits = (result: Json): Split[] => Object.values((at(result, "events", "splits") ?? {}) as Record<string, Json>).flatMap((s) => {
  const [date, to, from] = [num(at(s, "date")), num(at(s, "numerator")), num(at(s, "denominator"))];
  return date === null || !to || !from ? [] : [{ date: isoDay(date), ratio: to / from }];
}).sort((a, b) => a.date.localeCompare(b.date));
export const parseSplits = (json: Json) => readSplits(at(json, "chart", "result", 0));

/** The first number in a filing's address is the company it belongs to. */
export const parseFilingNumber = (json: Json): string | null => /sec-filings\/0*(\d{1,10})\//.exec(JSON.stringify(json ?? ""))?.[1] ?? null;

export function parseQuote(json: Json): Quote | null {
  const result = at(json, "chart", "result", 0);
  const meta = at(result, "meta");
  const kind = KINDS[String(at(meta, "instrumentType"))];
  const raw = num(at(meta, "regularMarketPrice"));
  const ticker = text(at(meta, "symbol"));
  const code = text(at(meta, "currency"));
  if (!kind || raw === null || raw <= 0 || !ticker || !code) return null;
  const { currency, divide } = major(code);
  const closes = list(at(result, "indicators", "quote", 0, "close"));
  const history = list(at(result, "timestamp")).flatMap((t, i) => {
    const [time, close] = [num(t), num(closes[i])];
    return time === null || close === null || close <= 0 ? [] : [{ date: isoDay(time), value: close / divide }];
  });
  const today = isoDay(num(at(meta, "regularMarketTime")) ?? Date.now() / 1000);
  const before = history.filter((p) => p.date < today).at(-1)?.value;
  const price = raw / divide;
  const dividends = Object.values((at(result, "events", "dividends") ?? {}) as Record<string, Json>).flatMap((d) => {
    const [date, amount] = [num(at(d, "date")), num(at(d, "amount"))];
    return date === null || amount === null ? [] : [{ date: isoDay(date), amount: amount / divide }];
  }).sort((a, b) => a.date.localeCompare(b.date));
  return {
    ticker, kind, quotedIn: quotedIn(code), name: text(at(meta, "longName")) ?? text(at(meta, "shortName")) ?? ticker, exchange: text(at(meta, "fullExchangeName")) ?? "",
    price: { value: price, currency, period: "Latest price", source: SOURCE, updated: today, kind: "market" },
    dayChange: before ? price / before - 1 : null, history, dividends, splits: readSplits(result),
  };
}

export function parseSearch(json: Json): Match[] {
  return list(at(json, "quotes")).flatMap((q) => {
    const kind = KINDS[String(at(q, "quoteType"))];
    const ticker = text(at(q, "symbol"));
    return kind && ticker ? [{ ticker, kind, name: text(at(q, "longname")) ?? text(at(q, "shortname")) ?? ticker, exchange: text(at(q, "exchDisp")) ?? "" }] : [];
  });
}

const SECTORS: Record<string, string> = {
  realestate: "Property", consumer_cyclical: "Consumer goods", basic_materials: "Materials", consumer_defensive: "Everyday essentials", technology: "Technology",
  communication_services: "Communication", financial_services: "Financial", utilities: "Utilities", industrials: "Industrial", energy: "Energy", healthcare: "Healthcare",
};

const LABELS: Record<string, string> = {
  "Real Estate": "Property", "Consumer Cyclical": "Consumer goods", "Basic Materials": "Materials", "Consumer Defensive": "Everyday essentials", "Communication Services": "Communication", "Financial Services": "Financial", Industrials: "Industrial",
};
/** Companies and funds name the same sectors differently, so both use these. */
export const sectorName = (sector: string | null) => (sector ? (LABELS[sector] ?? sector) : "Unknown");

export function parseDetails(json: Json, price: number): Details {
  const r = at(json, "quoteSummary", "result", 0);
  const [about, stats, money, summary] = ["assetProfile", "defaultKeyStatistics", "financialData", "summaryDetail"].map((m) => at(r, m));
  const currency = text(at(money, "financialCurrency"));
  const next = list(at(r, "earningsTrend", "trend")).find((t) => at(t, "period") === "+1y");
  const marketCap = num(at(r, "price", "marketCap")) ?? num(at(summary, "marketCap"));
  const quarter = text(at(stats, "mostRecentQuarter", "fmt"));
  const holdings = list(at(r, "topHoldings", "holdings")).flatMap((h) => {
    const [name, share] = [text(at(h, "holdingName")) ?? text(at(h, "symbol")), num(at(h, "holdingPercent"))];
    return name && share ? [{ ticker: text(at(h, "symbol")), name, share }] : [];
  });
  const sectors = list(at(r, "topHoldings", "sectorWeightings")).flatMap((s) => Object.entries((s ?? {}) as Record<string, Json>)).flatMap(([key, value]) => {
    const share = num(value);
    return share ? [{ name: SECTORS[key] ?? key, share }] : [];
  }).sort((a, b) => b.share - a.share);
  const results = text(at(r, "calendarEvents", "earnings", "earningsDate", 0, "fmt"));
  return {
    results: results ? { date: results, estimate: at(r, "calendarEvents", "earnings", "isEarningsDateEstimate") !== false } : null,
    profile: {
      sector: text(at(about, "sector")), industry: text(at(about, "industry")), country: text(at(about, "country")),
      employees: num(at(about, "fullTimeEmployees")), description: text(at(about, "longBusinessSummary")),
    },
    fund: holdings.length || sectors.length ? { holdings, sectors } : null,
    filer: parseFilingNumber(at(json, "quoteSummary", "result", 0, "secFilings")),
    snapshot: currency && quarter ? {
      currency, marketCap, shares: marketCap && price > 0 ? marketCap / price : null,
      origin: { currency, period: `12 months to ${day(quarter)}`, source: SOURCE, updated: quarter, kind: "reported" },
      revenue: num(at(money, "totalRevenue")), netIncome: num(at(stats, "netIncomeToCommon")), ebitda: num(at(money, "ebitda")),
      cash: num(at(money, "totalCash")), debt: num(at(money, "totalDebt")), recentGrowth: num(at(money, "revenueGrowth")),
      expected: { revenueGrowth: num(at(next, "revenueEstimate", "growth")), earningsGrowth: num(at(next, "growth")), forwardPE: num(at(summary, "forwardPE")) },
    } : null,
  };
}

const between = (field: string, low?: number, high?: number): Json[] => [
  ...(low === undefined ? [] : [{ operator: "GT", operands: [field, low] }]), ...(high === undefined ? [] : [{ operator: "LT", operands: [field, high] }]),
];
const either = (field: string, values: string[]): Json => ({ operator: "OR", operands: values.map((v) => ({ operator: "EQ", operands: [field, v] })) });

/** Only main exchanges, because the same company often also trades on smaller ones. */
export function screenQuery(s: Screen): Json {
  const exchanges = [...(s.market === "UK" ? [] : ["NMS", "NGM", "NCM", "NYQ", "ASE"]), ...(s.market === "US" ? [] : ["LSE"])];
  return { operator: "AND", operands: [
    either("exchange", exchanges),
    ...(s.sector ? [{ operator: "EQ", operands: ["sector", s.sector] }] : []),
    ...(s.industry ? [{ operator: "EQ", operands: ["industry", s.industry.replace(" - ", "—")] }] : []),
    ...between("intradaymarketcap", s.minSize ?? 1, s.maxSize), // preferred shares have no size, so this leaves them out
    ...between("peratio.lasttwelvemonths", s.maxPE === undefined ? undefined : 0, s.maxPE),
    ...between("forward_dividend_yield", s.minYield), ...between("totalrevenues1yrgrowth.lasttwelvemonths", s.minGrowth),
    ...between("returnonequity.lasttwelvemonths", s.minReturn), ...between("netincomemargin.lasttwelvemonths", s.minMargin),
    ...between("totaldebtequity.lasttwelvemonths", undefined, s.maxDebt),
  ] };
}

/** Funds listed in London worth at least half a billion. */
export const FUND_QUERY: Json = { operator: "AND", operands: [{ operator: "EQ", operands: ["exchange", "LSE"] }, { operator: "GT", operands: ["fundnetassets", 5e8] }] };
export function parseFunds(json: Json): { total: number; found: Listing[] } {
  const result = at(json, "finance", "result", 0);
  if (!result) throw new Error("Yahoo Finance gave no fund list");
  const found = list(at(result, "quotes")).flatMap((q): Listing[] => {
    const [ticker, name, code, size, first] = [text(at(q, "symbol")), text(at(q, "longName")), text(at(q, "currency")), num(at(q, "netAssets")), num(at(q, "firstTradeDateMilliseconds"))];
    if (!ticker || !name || !code || !size || /^0[A-Z0-9]{3}\.L$/.test(ticker)) return []; // London's copies of US funds, which UK investors can't buy
    return [{ ticker, name, currency: major(code).currency, fee: num(at(q, "netExpenseRatio")), size, since: first === null ? null : new Date(first).getUTCFullYear() }];
  });
  return { total: num(at(result, "total")) ?? 0, found };
}

export function parseScreen(json: Json): { total: number; found: Found[] } {
  const result = at(json, "finance", "result", 0);
  if (!result) throw new Error("Yahoo Finance gave no screener result");
  const seen = new Set<string>();
  const found = list(at(result, "quotes")).flatMap((q) => {
    const [ticker, code, price, size] = [text(at(q, "symbol")), text(at(q, "currency")), num(at(q, "regularMarketPrice")), num(at(q, "marketCap"))];
    const name = text(at(q, "longName")) ?? text(at(q, "shortName"));
    if (!ticker || !code || !name || price === null || !size || seen.has(name)) return []; // some companies have two kinds of share
    if (/^0[A-Z0-9]{3}\.L$/.test(ticker)) return []; // London's copies of foreign shares, such as Microsoft
    seen.add(name);
    const { currency, divide } = major(code);
    const [dividend, year] = [num(at(q, "dividendYield")), num(at(q, "fiftyTwoWeekChangePercent"))];
    return [{
      ticker, name, exchange: text(at(q, "fullExchangeName")) ?? "", price: price / divide, currency, quotedIn: quotedIn(code), size, pe: num(at(q, "trailingPE")), forwardPE: num(at(q, "forwardPE")),
      dividendYield: dividend === null ? null : dividend / 100, yearChange: year === null ? null : year / 100,
    }];
  });
  return { total: num(at(result, "total")) ?? found.length, found };
}

/** Yahoo's names for each yearly line. */
export const ANNUAL = [
  "TotalRevenue", "OperatingRevenue", "CostOfRevenue", "GrossProfit", "OperatingIncome", "InterestExpense", "TaxProvision", "NetIncome",
  "NetIncomeCommonStockholders", "OrdinarySharesNumber", "CashCashEquivalentsAndShortTermInvestments", "CurrentAssets", "TotalAssets",
  "CurrentLiabilities", "TotalDebt", "TotalLiabilitiesNetMinorityInterest", "StockholdersEquity", "OperatingCashFlow", "CapitalExpenditure",
  "FreeCashFlow", "StockBasedCompensation", "CashDividendsPaid", "RepurchaseOfCapitalStock", "IssuanceOfCapitalStock",
] as const;
type Annual = (typeof ANNUAL)[number];

const minus = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b);
const spent = (value: number | null) => (value === null ? null : Math.abs(value)); // cash going out arrives as a negative

/**
 * `sharesNow` is only used to spot foreign shares sold in bundles, such as TSMC in New York, where one share there stands for five at home.
 */
export function parseFinancials(json: Json, sharesNow: number | null): FinancialYear[] {
  const byYear = new Map<string, { currency: string; values: Partial<Record<Annual, number>> }>();
  for (const series of list(at(json, "timeseries", "result"))) {
    const type = String(at(series, "meta", "type", 0));
    for (const entry of list(at(series, type))) {
      const [end, value] = [text(at(entry, "asOfDate")), num(at(entry, "reportedValue"))];
      if (!end || value === null) continue;
      const year = byYear.get(end) ?? { currency: text(at(entry, "currencyCode")) ?? "USD", values: {} };
      year.values[type.replace("annual", "") as Annual] = value;
      byYear.set(end, year);
    }
  }
  const years = [...byYear].filter(([, y]) => y.values.NetIncome !== undefined).sort(([a], [b]) => a.localeCompare(b));
  const lastShares = years.at(-1)?.[1].values.OrdinarySharesNumber;
  const bundle = sharesNow && lastShares && sharesNow / lastShares < 0.6 ? sharesNow / lastShares : 1;
  return years.map(([end, { currency, values }]) => {
    const v = (key: Annual) => values[key] ?? null;
    const [cost, gross, operatingIncome] = [v("CostOfRevenue"), v("GrossProfit"), v("OperatingIncome")];
    const revenue = v("TotalRevenue") ?? (cost !== null && gross !== null ? cost + gross : v("OperatingRevenue"));
    const netIncome = v("NetIncomeCommonStockholders") ?? v("NetIncome");
    const count = v("OrdinarySharesNumber");
    const shares = count ? count * bundle : null;
    const dividendsPaid = spent(v("CashDividendsPaid"));
    const label = `FY${end.slice(0, 4)}`;
    const lines: Record<Line, number | null> = {
      revenue, costOfSales: cost, grossProfit: gross, operatingCosts: minus(gross, operatingIncome), operatingIncome,
      interest: spent(v("InterestExpense")), tax: v("TaxProvision"), netIncome, dilutedShares: shares, eps: netIncome !== null && shares ? netIncome / shares : null,
      cash: v("CashCashEquivalentsAndShortTermInvestments"), currentAssets: v("CurrentAssets"), totalAssets: v("TotalAssets"),
      currentLiabilities: v("CurrentLiabilities"), debt: v("TotalDebt"), equity: v("StockholdersEquity"),
      totalLiabilities: v("TotalLiabilitiesNetMinorityInterest") ?? minus(v("TotalAssets"), v("StockholdersEquity")),
      operatingCashFlow: v("OperatingCashFlow"), capex: spent(v("CapitalExpenditure")), freeCashFlow: v("FreeCashFlow"), stockPay: v("StockBasedCompensation"),
      dividendsPaid, buybacks: spent(v("RepurchaseOfCapitalStock")), sharesIssued: v("IssuanceOfCapitalStock"),
      dividendPerShare: dividendsPaid !== null && shares ? dividendsPaid / shares : null,
    };
    return { label, end, origin: { currency, period: `${label}, year to ${day(end)}`, source: SOURCE, updated: end, kind: "reported" }, lines };
  });
}

/** One, three and twelve month figures, for the summary of the latest results. `series` comes from three requests and `summary` holds the newest quarters. */
export function parseLatest(series: Json[], summary: Json): Raw {
  let currency = "USD";
  const [quarters, trailing, annual] = (["quarterly", "trailing", "annual"] as const).map((prefix, i) => {
    const periods = new Map<string, Period>();
    const at_ = (end: string) => periods.get(end) ?? periods.set(end, { end, revenue: null, profit: null, cash: null, shares: null }).get(end)!;
    for (const one of list(at(series[i], "timeseries", "result"))) {
      const type = String(at(one, "meta", "type", 0));
      const names: Record<string, "revenue" | "profit" | "cash" | "shares" | undefined> = { TotalRevenue: "revenue", OperatingRevenue: "revenue", NetIncome: "profit", OperatingCashFlow: "cash", OrdinarySharesNumber: "shares" };
      const field = names[type.slice(prefix.length)];
      for (const entry of list(at(one, type))) {
        const [end, value] = [text(at(entry, "asOfDate")), num(at(entry, "reportedValue"))];
        if (!end || value === null || !field) continue;
        if (field !== "shares") currency = text(at(entry, "currencyCode")) ?? currency;
        if (type.endsWith("OperatingRevenue") && at_(end).revenue !== null) continue; // the total is preferred
        at_(end)[field] = value;
      }
    }
    return periods;
  }) as [Map<string, Period>, Map<string, Period>, Map<string, Period>];
  const result = at(summary, "quoteSummary", "result", 0);
  for (const q of list(at(result, "incomeStatementHistoryQuarterly", "incomeStatementHistory"))) {
    const [end, revenue, profit] = [text(at(q, "endDate", "fmt")), num(at(q, "totalRevenue")), num(at(q, "netIncome")) || null]; // a missing profit arrives as nought
    if (!end || !revenue) continue;
    // The two sources can date the same quarter a few days apart.
    const same = [...quarters.values()].find((p) => Math.abs(Date.parse(p.end) - Date.parse(end)) < 10 * 86_400_000);
    if (same) { same.revenue ??= revenue; same.profit ??= profit; } else quarters.set(end, { end, revenue, profit, cash: null, shares: null });
  }
  const surprises = list(at(result, "earningsHistory", "history")).flatMap((h) => {
    const [end, actual, estimate] = [text(at(h, "quarter", "fmt")), num(at(h, "epsActual")), num(at(h, "epsEstimate"))];
    return end && actual !== null && estimate !== null ? [{ end, actual, estimate }] : [];
  });
  return { currency, quarters: [...quarters.values()], trailing: [...trailing.values()], annual: [...annual.values()], surprises };
}

/** Headlines that name the company. If there are only a few, ones Yahoo merely tags with it are added, though those can be loosely related. */
/** Yahoo has no news under London tickers, so those are searched and matched by the start of the company's name. */
export function newsName(ticker: string, name: string): string | null {
  if (!ticker.includes(".")) return null;
  const words = name.replace(/\bp\.?l\.?c\b\.?/gi, "").split(/[\s,.()]+/).filter((w) => (w.length > 1 || w === "&") && !/^(the|holdings?|group|inc|ltd|limited|company|sa|ag|nv)$/i.test(w));
  const [first, second] = words;
  if (!first) return null;
  return first.includes("&") || !second ? first : words.slice(0, second === "&" ? 3 : 2).join(" ");
}

export function parseNews(json: Json, ticker: string, name: string): Story[] {
  const word = (newsName(ticker, name) ?? name.split(/[\s,.]+/).find((w) => w.length > 2 && !/^(the|holdings|group|inc|plc)$/i.test(w)))?.toLowerCase();
  const whole = word && new RegExp(`(^|[^a-z0-9])${word.replace(/[^a-z0-9 ]/g, "\\$&")}([^a-z0-9]|$)`);
  const stories = list(at(json, "news")).flatMap((n) => {
    const [title, url, time] = [text(at(n, "title")), text(at(n, "link")), num(at(n, "providerPublishTime"))];
    if (!title || !url?.startsWith("https://") || time === null) return [];
    const named = Boolean(whole && whole.test(title.toLowerCase()));
    return [{ named, tagged: list(at(n, "relatedTickers")).includes(ticker), story: { title, url, date: isoDay(time), source: text(at(n, "publisher")) ?? "Unknown source", ticker, named } }];
  });
  const named = stories.filter((s) => s.named);
  const extra = stories.filter((s) => !s.named && s.tagged).slice(0, Math.max(0, 4 - named.length));
  return [...named, ...extra].map((s) => s.story).sort((a, b) => b.date.localeCompare(a.date));
}
