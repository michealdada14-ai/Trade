import { describe, expect, it } from "vitest";
import { extend, OFFICIAL, parseFacts } from "@/lib/data/sec-parse";
import { parseFilingNumber } from "@/lib/data/yahoo-parse";
import { year } from "./fixtures";

/** One filing a year, each showing that year and the one before. */
const facts = (values: Record<number, number>, over: object = {}) => {
  const rows = (scale: number) => Object.keys(values).map(Number).flatMap((filedFor) => [filedFor - 1, filedFor].filter((y) => values[y] !== undefined).map((y) => ({ start: `${y}-01-01`, end: `${y}-12-31`, val: (values[y] ?? 0) * scale, form: "10-K", filed: `${filedFor + 1}-02-20` })));
  const usd = (scale: number) => ({ units: { USD: rows(scale) } });
  return { facts: { "us-gaap": { Revenues: usd(1), NetIncomeLoss: usd(0.1), InterestExpense: usd(0.5), WeightedAverageNumberOfDilutedSharesOutstanding: { units: { shares: rows(0).map((r) => ({ ...r, val: 100 })) } }, ...over } } };
};
const SALES = { 2018: 500, 2019: 600, 2020: 700, 2021: 800, 2022: 900, 2023: 1000 };
const recent = [2022, 2023].map((n) => year(n, { revenue: n === 2022 ? 900 : 1000, netIncome: n === 2022 ? 90 : 100, interest: 10, dilutedShares: 100, eps: n === 2022 ? 0.9 : 1 }));

describe("official filings", () => {
  it("adds older years, marked with their source, and checks the recent ones", () => {
    const all = extend(recent, parseFacts(facts(SALES), "USD", []));
    expect(all.map((y) => y.label)).toEqual(["FY2018", "FY2019", "FY2020", "FY2021", "FY2022", "FY2023"]);
    expect(all[0]).toMatchObject({ origin: { source: OFFICIAL }, lines: { revenue: 500, netIncome: 50, eps: 0.5 } });
    expect(all[0]).not.toHaveProperty("differs");
    expect(all[5]?.differs).toEqual([]);
  });
  it("leaves out a line the two sources define differently", () => expect(extend(recent, parseFacts(facts(SALES), "USD", []))[0]?.lines.interest).toBeNull());
  it("flags a recent figure that disagrees with the filing", () => {
    const off = recent.map((y, i) => (i ? { ...y, lines: { ...y.lines, revenue: 1200 } } : y));
    expect(extend(off, parseFacts(facts(SALES), "USD", [])).at(-1)?.differs).toEqual(["revenue"]);
  });
  it("adjusts share counts only for real splits made after the filing", () => {
    const [first] = parseFacts(facts(SALES), "USD", [{ date: "2015-01-01", ratio: 7 }, { date: "2023-06-01", ratio: 4 }, { date: "2023-07-01", ratio: 1.281 }, { date: "2023-08-01", ratio: 0.1 }]);
    expect(first?.lines.dilutedShares).toBeCloseTo(40);
  });
  it("stops at a missing year", () => {
    const { 2020: _, ...gappy } = SALES;
    expect(extend(recent, parseFacts(facts(gappy), "USD", [])).map((y) => y.label)).toEqual(["FY2021", "FY2022", "FY2023"]);
  });
  it("stops where a business was sold and older years weren't restated", () => {
    const sold = facts(SALES);
    const rows = sold.facts["us-gaap"].Revenues.units.USD;
    rows.push({ start: "2022-01-01", end: "2022-12-31", val: 90, form: "10-K", filed: "2024-03-01" });
    const now = recent.map((y, i) => (i ? y : { ...y, lines: { ...y.lines, revenue: 90 } }));
    expect(extend(now, parseFacts(sold, "USD", [])).map((y) => y.label)).toEqual(["FY2022", "FY2023"]);
  });
  it("ignores quarters, and dates years ending in early January by the year before", () => {
    const rows = [{ start: "2022-10-01", end: "2022-12-31", val: 1, form: "10-K", filed: "2023-02-01" }, { start: "2021-01-03", end: "2022-01-01", val: 9, form: "10-K", filed: "2022-02-01" }];
    expect(parseFacts({ facts: { "us-gaap": { NetIncomeLoss: { units: { USD: rows } } } } }, "USD", []).map((y) => y.label)).toEqual(["FY2021"]);
  });
  it("changes nothing when the filings don't match or are empty", () => {
    expect(extend(recent, parseFacts(null, "USD", []))).toBe(recent);
    expect(extend(recent, parseFacts(facts({ 2022: 5, 2023: 6 }), "USD", []))).toBe(recent);
  });
  it("reads the company number from a filing address", () => {
    expect(parseFilingNumber({ url: "https://cdn.yahoofinance.com/prod/sec-filings/0001045810/000104581026000001/x.htm" })).toBe("1045810");
    expect(parseFilingNumber(null)).toBeNull();
  });
});
