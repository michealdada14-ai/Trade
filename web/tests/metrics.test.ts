import { describe, expect, it } from "vitest";
import { type FinancialYear, type Line, LINES } from "@/lib/data/types";
import { highlights } from "@/lib/engine/highlights";
import { dividendStreak, growthTrend, levelTrend, metrics, yearlyGrowth } from "@/lib/engine/metrics";
import { show } from "@/lib/format";

const BASE: Partial<Record<Line, number>> = {
  revenue: 1000, grossProfit: 600, operatingIncome: 250, interest: 50, tax: 40, netIncome: 160, dilutedShares: 100, eps: 1.6, cash: 300,
  currentAssets: 400, currentLiabilities: 200, debt: 500, equity: 500, freeCashFlow: 120, stockPay: 10, dividendsPaid: 40, dividendPerShare: 0.4,
};
const year = (n: number, over: Partial<Record<Line, number | null>> = {}): FinancialYear => ({
  label: `FY${n}`, end: `${n}-12-31`, origin: { currency: "USD", period: "", source: "", updated: "2026-01-01", kind: "reported" },
  lines: { ...(Object.fromEntries(LINES.map((l) => [l, BASE[l] ?? null])) as Record<Line, number | null>), ...over },
});
const get = (years: FinancialYear[], key: string, industry = "Semiconductors") => metrics(years, industry).find((m) => m.key === key);

describe("calculations, checked against hand-worked answers", () => {
  it.each([["grossMargin", 0.6], ["operatingMargin", 0.25], ["netMargin", 0.16], ["roe", 0.32], ["roic", 0.2], ["debtToEquity", 1], ["interestCover", 5], ["currentRatio", 2], ["payout", 0.25]])(
    "%s is %d", (key, expected) => expect(get([year(2025)], key)?.latest).toBeCloseTo(expected));

  it("averages growth over 1, 3, 5 and 10 years", () => {
    const years = Array.from({ length: 11 }, (_, i) => year(2015 + i, { revenue: 1000 * 1.1 ** i }));
    const spans = get(years, "revenue")?.spans;
    for (const s of [1, 3, 5, 10] as const) expect(spans?.[s].value).toBeCloseTo(0.1);
    expect(get(years, "revenue")?.trend).toBe("Steady");
  });

  it("never invents growth from a loss or missing history", () => {
    expect(yearlyGrowth(-5, 10, 3)).toEqual({ value: null, gap: "loss" });
    expect(yearlyGrowth(undefined, 10, 3)).toEqual({ value: null, gap: "missing" });
    expect(get([year(2024), year(2025)], "revenue")?.spans[10]).toEqual({ value: null, gap: "missing" });
  });

  it("gives no ratio when the bottom number is negative or missing", () => {
    expect(get([year(2025, { equity: -10 })], "roe")?.latest).toBeNull();
    expect(get([year(2025, { operatingIncome: -10 })], "interestCover")?.latest).toBeNull();
    expect(get([year(2025, { debt: null })], "debtToEquity")?.latest).toBeNull();
  });
});

describe("trends", () => {
  it("knows which direction is better", () => {
    expect(levelTrend([1, 1, 1, 2])).toBe("Improving");
    expect(levelTrend([1, 1, 1, 2], true)).toBe("Deteriorating");
    expect(levelTrend([1, 1, 1, 1.04])).toBe("Steady");
    expect(levelTrend([-1, -1, -1, -2])).toBe("Deteriorating");
    expect(levelTrend([1, 2])).toBe("Not enough data");
  });
  it("compares recent growth with earlier growth", () => {
    expect(growthTrend([100, 105, 110, 115, 140, 170, 200])).toBe("Growing faster");
    expect(growthTrend([100, 130, 160, 200, 205, 210, 215])).toBe("Growing slower");
    expect(growthTrend([100, 130, 160, 200, 190, 180, 170])).toBe("Deteriorating");
    expect(growthTrend([100, 105, 110, 150])).toBe("Growing faster"); // four years, all the free data has
    expect(growthTrend([-10, -20, -30, -60])).toBe("Deteriorating");
  });
});

describe("highlights", () => {
  it("flags serious problems with evidence", () => {
    const years = [2022, 2023, 2024, 2025].map((n, i) => year(n, { netIncome: -50, freeCashFlow: -100, dilutedShares: 100 * 1.2 ** i, equity: 200 }));
    const { concerns } = highlights(metrics(years, "Technology"), years, "Technology");
    expect(concerns.map((c) => c.title)).toEqual(expect.arrayContaining(["Losing money", "Spending more cash than it makes", "High debt", "Your share of the company is shrinking"]));
    expect(concerns.find((c) => c.title.startsWith("Spending"))?.evidence).toContain("3.0 years");
  });
  it("copes with no accounts", () => expect(highlights([], [], "Technology")).toEqual({ strengths: [], concerns: [] }));
  it("counts dividend rises up to the latest year", () => {
    expect(dividendStreak([0.1, 0.3, 0.2, 0.3, 0.4].map((d, i) => year(2021 + i, { dividendPerShare: d })))).toBe(2);
    expect(dividendStreak([year(2024), year(2025)])).toBe(0);
  });
});

it("leaves out measures that mislead for banks and insurers, but not other finance companies", () => {
  for (const industry of ["Banks - Diversified", "Insurance - Life"]) {
    const keys = metrics([year(2025)], industry).map((m) => m.key);
    expect(keys).toContain("roe");
    for (const k of ["debtToEquity", "freeCashFlow", "roic", "grossMargin"]) expect(keys).not.toContain(k);
  }
  expect(metrics([year(2025)], "Credit Services").map((m) => m.key)).toContain("freeCashFlow");
});

it("writes large and negative amounts clearly", () => {
  expect(show(26.4e9, { kind: "money", currency: "USD" })).toBe("$26.4bn");
  expect(show(-118e6, { kind: "money", currency: "GBP" })).toBe("-£118m");
  expect(show(4.9e12, { kind: "money", currency: "TWD" })).toBe("NT$4.9tn"); // never a plain dollar sign
  expect(show(0, { kind: "money", currency: "GBP" })).toBe("£0");
});
