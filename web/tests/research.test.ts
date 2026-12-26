import { describe, expect, it } from "vitest";
import { parseScreen, screenQuery } from "@/lib/data/yahoo-parse";
import { understand } from "@/lib/engine/ask";
import { multipleNow, outlook, outlooks } from "@/lib/engine/forecast";
import { metrics } from "@/lib/engine/metrics";
import { recent } from "@/lib/engine/recent";
import { risks, worstFall } from "@/lib/engine/risks";
import { attractiveness, band, quality } from "@/lib/engine/scores";
import { type Inputs, setUp } from "@/lib/engine/valuation";
import { combine } from "@/lib/look-inside";
import { change, NOTHING, plainTag, Saved } from "@/lib/saved";
import { company, year, YEARS } from "./fixtures";

const all = metrics(YEARS, "Semiconductors");

describe("forecast", () => {
  const inputs: Inputs = { price: 10, currency: "USD", rate: 1, shares: 100, revenue: 1000, margin: 0.2, tax: 0.25, conversion: 1, cash: 50, debt: 50 };
  const flat = { growth: 0, margin: 0.2, discount: 0.1, terminal: 0, dilution: 0, years: 10, multiple: 10 };
  it("matches hand-worked figures: 150 profit × 10, plus 5 years of 150 cash, over 100 shares", () => {
    const five = outlook(inputs, flat)[5];
    expect(five?.price).toBeCloseTo(22.5);
    expect(five?.yearly).toBeCloseTo((22.5 / 10) ** (1 / 5) - 1);
    expect(outlook(inputs, { ...flat, dilution: 0.1 })[10]?.price).toBeCloseTo(30 / 1.1 ** 5);
    expect(outlook({ ...inputs, rate: 0.5 }, flat)[5]?.price).toBeCloseTo(11.25);
    expect(multipleNow(inputs)).toBeCloseTo(1000 / 150);
  });
  it("shows a total loss as zero, never less", () => expect(outlook(inputs, { ...flat, margin: -0.5 })[10]?.price).toBe(0));
  it("orders the three cases", () => {
    const result = setUp(company(), YEARS, 1, 1);
    if (result.blocked) throw new Error(result.blocked);
    const end = (c: "bear" | "base" | "bull") => outlook(result.setup.inputs, outlooks(result.setup)[c])[10]?.price ?? 0;
    expect(end("bear")).toBeLessThan(end("base"));
    expect(end("base")).toBeLessThan(end("bull"));
  });
});

describe("risks", () => {
  const titles = (level: string, list: ReturnType<typeof risks>) => list.filter((r) => r.level === level).map((r) => r.title);
  it("finds serious problems, with the figures", () => {
    const bad = [2022, 2023, 2024, 2025].map((n, i) => year(n, { revenue: 100, netIncome: -50, freeCashFlow: -100, cash: 150, dilutedShares: 100 * 1.2 ** i, equity: 200, debt: 600 }));
    const list = risks(company({ splits: [{ date: "2025-01-02", ratio: 0.1 }], snapshot: null }), bad, metrics(bad, null));
    expect(titles("serious", list)).toEqual(expect.arrayContaining(["Losing money", "Spending more cash than it makes", "High debt", "Your share of the company is shrinking", "Has merged its shares to lift the price"]));
    expect(list.find((r) => r.title.startsWith("Spending"))?.evidence).toContain("1.5 years");
  });
  it("passes a healthy company, and leaves out checks without data", () => {
    const list = risks(company({ snapshot: null }), YEARS, all);
    expect(titles("serious", list)).toEqual([]);
    expect(titles("fine", list)).toContain("Making a profit");
    expect(risks(company({ snapshot: null }), [], [])).toEqual([]);
  });
  it("warns when record profits follow a poor year", () => {
    const swing = [-0.2, 0.05, 0.3, 0.5].map((m, i) => year(2022 + i, { revenue: 100, operatingIncome: 100 * m, netIncome: 80 * m }));
    expect(titles("serious", risks(company({ snapshot: null }), swing, metrics(swing, null)))).toContain("Profits swing a lot, and may be near a peak");
    expect(titles("fine", risks(company({ snapshot: null }), YEARS, all))).toContain("Profits have been fairly steady");
  });
  it("measures the worst fall from a high", () => expect(worstFall([10, 20, 5, 30, 20])).toBe(0.75));
});

describe("scores", () => {
  const price = { ratios: [], safety: 0.3, yearly: 0.15, profitable: true };
  it("scores a good company above a poor one, from 0 to 100", () => {
    const poorYears = YEARS.map((y, i) => ({ ...y, lines: { ...y.lines, netIncome: -100, eps: -1, operatingIncome: -90, revenue: 700 * 0.9 ** i, dilutedShares: 100 * 1.3 ** i } }));
    const good = quality(company(), YEARS, all).total ?? 0;
    const poor = quality(company(), poorYears, metrics(poorYears, "Semiconductors")).total ?? 100;
    expect(good).toBeGreaterThan(65);
    expect(poor).toBeLessThan(35);
  });
  it("shares out the weight of missing parts, and gives no score when too much is missing", () => {
    const score = attractiveness(company({ snapshot: null }), [{ title: "", level: "fine", evidence: "" }], price);
    expect(score.parts.find((p) => p.name === "Valuation")?.score).toBeNull();
    expect(score.total).toBe(100);
    expect(quality(company(), [], []).total).toBeNull();
  });
  it("gives a loss-making company no credit for a fair value", () => {
    expect(attractiveness(company(), [], { ...price, safety: null, profitable: false }).parts.find((p) => p.name === "Margin of safety")).toMatchObject({ score: 0 });
  });
  it("names the bands", () => expect([80, 60, 45, 10].map(band)).toEqual(["Strong", "Good", "Mixed", "Weak"]));
});

describe("plain-English screener", () => {
  it.each([
    ["Quality UK companies with low debt", { market: "UK", minReturn: 15, maxDebt: 50 }],
    ["US tech growing over 20% with P/E under 25", { market: "US", sector: "Technology", minGrowth: 20, maxPE: 25 }],
    ["UK dividends above 5%", { market: "UK", minYield: 5 }],
    ["Cheap profitable small companies", { market: "both", maxPE: 15, minMargin: 0, maxSize: 2e9 }],
    ["healthcare worth over £10bn with margins above 15%", { market: "both", sector: "Healthcare", minMargin: 15, minSize: 10e9 }],
    ["companies with a pe below 12.5 and yield over 4 percent", { market: "both", maxPE: 12.5, minYield: 4 }],
  ])("%s", (text, expected) => expect(understand(text).screen).toEqual(expected));
  it("admits when it understands nothing", () => expect(understand("banana").rules).toEqual([]));
  it("builds the search and tidies the results", () => {
    expect(JSON.stringify(screenQuery({ market: "UK", industry: "Banks - Diversified" }))).toContain("Banks—Diversified");
    expect(JSON.stringify(screenQuery({ market: "UK" }))).not.toContain("NYQ");
    const quote = { symbol: "TSCO.L", longName: "Tesco PLC", currency: "GBp", regularMarketPrice: 537, marketCap: 33e9, dividendYield: 2.7 };
    const { total, found } = parseScreen({ finance: { result: [{ total: 9, quotes: [quote, { ...quote, symbol: "TSCOX.L" }, { symbol: "PREF" }] }] } });
    expect(total).toBe(9);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ ticker: "TSCO.L", price: 5.37, currency: "GBP", dividendYield: expect.closeTo(0.027), pe: null });
  });
});

it("opens up funds to show what you really own", () => {
  const profile = company().profile;
  const fund = { holdings: [{ ticker: "NVDA", name: "NVIDIA Corp", share: 0.1 }], sectors: [{ name: "Technology", share: 1 }] };
  const { companies, sectors, seen } = combine([{ weight: 0.8, company: company({ ticker: "F", kind: "Fund", fund }) }, { weight: 0.2, company: company({ ticker: "NVDA", name: "NVIDIA", profile }) }]);
  expect(companies).toEqual([{ name: "NVIDIA", share: expect.closeTo(0.28) }]);
  expect(sectors).toEqual([{ name: "Technology", share: expect.closeTo(1) }]);
  expect(seen).toBeCloseTo(0.28);
});

it("summarises the last 30 days", () => {
  const prices = [["2026-11-20", 100], ["2026-12-01", 110], ["2026-12-02", 99], ["2026-12-24", 120]].map(([date, value]) => ({ date: String(date), value: Number(value) }));
  const r = recent(prices, prices.map((p) => ({ ...p, value: 50 })));
  expect(r?.move).toBeCloseTo(0.2);
  expect(r?.market).toBe(0);
  expect(r?.biggest[0]?.date).toBe("2026-12-24");
});

it("saves changes without losing or duplicating anything", () => {
  let s = change.own(NOTHING, { ticker: "A", quantity: 1, cost: 5 });
  s = change.own(change.own(s, { ticker: "B", quantity: 2 }), { ticker: "A", quantity: 3 });
  expect(s.holdings).toEqual([{ ticker: "A", quantity: 3 }, { ticker: "B", quantity: 2 }]);
  s = change.watch(change.watch(s, { ticker: "C", added: "2026-01-01" }), { ticker: "C", target: 9, added: "2026-02-02" });
  expect(s.watchlist).toEqual([{ ticker: "C", target: 9, added: "2026-01-01" }]);
  expect(change.unwatch(change.sell(s, "A"), "C")).toMatchObject({ holdings: [{ ticker: "B" }], watchlist: [] });
  expect(Saved.safeParse({ ...s, holdings: [{ ticker: "../x", quantity: 1 }] }).success).toBe(false);
});

it("recognises a saved file's version however it was sent", () => {
  for (const tag of ['"abc123"', 'W/"abc123"', '"abc123-gzip"', 'W/"abc123-br"']) expect(plainTag(tag), tag).toBe('"abc123"');
});
