import { describe, expect, it } from "vitest";
import { parseDetails, parseFinancials, parseNews, parseQuote, parseSearch } from "@/lib/data/yahoo-parse";

const day = (iso: string) => Date.parse(`${iso}T12:00:00Z`) / 1000;
const chart = (meta: object, dates: string[], close: (number | null)[], dividends = {}) => ({ chart: { result: [{ meta, timestamp: dates.map(day), events: { dividends }, indicators: { quote: [{ close }] } }] } });
const series = (type: string, values: [string, number][], currencyCode = "USD") => ({ meta: { type: [`annual${type}`] }, [`annual${type}`]: values.map(([asOfDate, raw]) => ({ asOfDate, currencyCode, reportedValue: { raw } })) });
const accounts = (...result: object[]) => ({ timeseries: { result } });

describe("prices", () => {
  const meta = { symbol: "TSCO.L", currency: "GBp", instrumentType: "EQUITY", regularMarketPrice: 537, regularMarketTime: day("2026-12-24"), longName: "Tesco PLC", fullExchangeName: "LSE" };
  it("turns pence into pounds everywhere, and skips blank days", () => {
    const q = parseQuote(chart(meta, ["2026-12-22", "2026-12-23", "2026-12-24"], [500, null, 537], { a: { date: day("2026-10-01"), amount: 4.5 } }));
    expect(q?.price).toMatchObject({ value: 5.37, currency: "GBP", updated: "2026-12-24" });
    expect(q?.history).toEqual([{ date: "2026-12-22", value: 5 }, { date: "2026-12-24", value: 5.37 }]);
    expect(q?.dividends).toEqual([{ date: "2026-10-01", amount: 0.045 }]);
    expect(q?.dayChange).toBeCloseTo(0.074);
  });
  it("gives nothing for unknown tickers or things that aren't shares", () => {
    expect(parseQuote(null)).toBeNull();
    expect(parseQuote(chart({ ...meta, instrumentType: "CURRENCY" }, [], []))).toBeNull();
  });
  it("lists only shares and funds in search", () => {
    expect(parseSearch({ quotes: [{ symbol: "NVDA", quoteType: "EQUITY", longname: "NVIDIA Corporation", exchDisp: "NASDAQ" }, { symbol: "NVDA=F", quoteType: "FUTURE" }] }))
      .toEqual([{ ticker: "NVDA", kind: "Company", name: "NVIDIA Corporation", exchange: "NASDAQ" }]);
  });
});

describe("accounts", () => {
  it("fills gaps from other lines without inventing anything", () => {
    const [y] = parseFinancials(accounts(
      series("CostOfRevenue", [["2025-12-31", 201]]), series("GrossProfit", [["2025-12-31", 9]]), series("OperatingRevenue", [["2025-12-31", 207]]),
      series("NetIncome", [["2025-12-31", -50]]), series("OrdinarySharesNumber", [["2025-12-31", 100]]), series("TotalAssets", [["2025-12-31", 500]]),
      series("StockholdersEquity", [["2025-12-31", 200]]), series("CapitalExpenditure", [["2025-12-31", -30]]),
    ), 105);
    expect(y).toMatchObject({ label: "FY2025", lines: { revenue: 210, eps: -0.5, totalLiabilities: 300, capex: 30, cash: null, freeCashFlow: null, dividendPerShare: null } });
  });
  it("adjusts for foreign shares sold in bundles, but not for ordinary changes", () => {
    const json = accounts(series("NetIncome", [["2024-12-31", 100], ["2025-12-31", 200]], "TWD"), series("OrdinarySharesNumber", [["2024-12-31", 50], ["2025-12-31", 50]], "TWD"));
    expect(parseFinancials(json, 10).map((y) => y.lines.eps)).toEqual([10, 20]); // five home shares in each one
    expect(parseFinancials(json, 45).map((y) => y.lines.eps)).toEqual([2, 4]);
    expect(parseFinancials(null, null)).toEqual([]);
  });
  it("reads company details, and leaves out empty ones", () => {
    const d = parseDetails({ quoteSummary: { result: [{
      assetProfile: { sector: "Technology", industry: "Semiconductors" }, financialData: { financialCurrency: "USD", totalRevenue: { raw: 1000 }, ebitda: {} },
      defaultKeyStatistics: { mostRecentQuarter: { fmt: "2026-10-25" } }, summaryDetail: { forwardPE: { raw: 8.5 } }, price: { marketCap: { raw: 5000 } },
      earningsTrend: { trend: [{ period: "0y", growth: { raw: 9 } }, { period: "+1y", growth: { raw: 0.7 }, revenueEstimate: { growth: { raw: 0.6 } } }] },
    }] } }, 50);
    expect(d.snapshot).toMatchObject({ shares: 100, revenue: 1000, ebitda: null, expected: { revenueGrowth: 0.6, earningsGrowth: 0.7, forwardPE: 8.5 } });
    expect(parseDetails(null, 50)).toMatchObject({ snapshot: null, fund: null });
  });
  it("keeps only news about the company, with safe links", () => {
    const item = (title: string, link = "https://x.com/a", relatedTickers: string[] = []) => ({ title, link, relatedTickers, providerPublishTime: day("2026-12-20"), publisher: "P" });
    const news = parseNews({ news: [item("Nvidia rises"), item("Weather today"), item("Chips", "https://x.com/b", ["NVDA"]), item("Nvidia", "javascript:alert(1)")] }, "NVDA", "NVIDIA Corporation");
    expect(news.map((n) => n.title)).toEqual(["Nvidia rises", "Chips"]);
  });
});
