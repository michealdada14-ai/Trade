import { describe, expect, it } from "vitest";
import { type Assumptions, cautiousGrowth, fairValue, growthAt, impliedGrowth, type Inputs, judge, pastPE, project, ratios, setUp } from "@/lib/engine/valuation";
import { company, year, YEARS } from "./fixtures";

const inputs: Inputs = { price: 10, currency: "USD", rate: 1, shares: 100, revenue: 1000, margin: 0.2, tax: 0.25, conversion: 1, cash: 0, debt: 0 };
const flat: Assumptions = { growth: 0, margin: 0.2, discount: 0.1, terminal: 0, dilution: 0, years: 10 };

describe("fair value, checked against hand-worked answers", () => {
  it("values level cash flows as a perpetuity: 150 a year at 10% is 1500, or 15 a share", () => {
    for (const years of [5, 10, 15]) expect(fairValue(inputs, { ...flat, years })).toBeCloseTo(15, 6);
  });
  it("matches the constant growth formula: 150 × 1.03 ÷ (10% − 3%) ÷ 100 shares", () => {
    expect(fairValue(inputs, { ...flat, growth: 0.03, terminal: 0.03 })).toBeCloseTo((150 * 1.03) / 0.07 / 100, 6);
  });
  it("adds cash, takes off debt, converts currency and counts new shares", () => {
    expect(fairValue({ ...inputs, cash: 200, debt: 500 }, flat)).toBeCloseTo(12, 6);
    expect(fairValue({ ...inputs, rate: 0.5 }, flat)).toBeCloseTo(7.5, 6);
    expect(fairValue(inputs, { ...flat, dilution: 0.1 })).toBeCloseTo(15 / 1.1 ** 5, 6);
  });
  it("moves the right way with each assumption", () => {
    const base = fairValue(inputs, flat);
    expect(fairValue(inputs, { ...flat, growth: 0.05 })).toBeGreaterThan(base);
    expect(fairValue(inputs, { ...flat, margin: 0.25 })).toBeGreaterThan(base);
    expect(fairValue(inputs, { ...flat, discount: 0.12 })).toBeLessThan(base);
    expect(fairValue(inputs, { ...flat, discount: 0.02, terminal: 0.03 })).toBeNaN();
  });
  it("eases growth to the long-term rate and moves margin over five years", () => {
    const a = { ...flat, growth: 0.2, terminal: 0.02, margin: 0.3 };
    expect([5, 10].map((y) => growthAt(a, y))).toEqual([0.2, expect.closeTo(0.02)]);
    expect(project(inputs, a)[4]?.profit).toBeCloseTo(1000 * 1.2 ** 5 * 0.3 * 0.75);
    expect(project(inputs, { ...a, years: 5 })).toHaveLength(5);
  });
  it("finds the growth today's price assumes", () => {
    const price = fairValue(inputs, { ...flat, growth: 0.12 });
    expect(impliedGrowth({ ...inputs, price }, flat)).toBeCloseTo(0.12, 5);
    expect(impliedGrowth({ ...inputs, price: 1e9 }, flat)).toBeNull();
  });
});

describe("starting assumptions", () => {
  it("doesn't assume that very fast growth lasts", () => {
    expect(cautiousGrowth([0.05], 1e9)).toBeCloseTo(0.05);
    expect(cautiousGrowth([1, 1], 1e9)).toBe(0.25);
    expect(cautiousGrowth([1, 1], 300e9)).toBe(0.15);
    expect(cautiousGrowth([-0.5], 1e9)).toBe(-0.05);
  });
  it("orders the cases, and refuses where the method doesn't fit", () => {
    const result = setUp(company(), YEARS, 1, 1);
    if (result.blocked) throw new Error(result.blocked);
    const { inputs: i, cases } = result.setup;
    const [bear, base, bull] = [cases.bear, cases.base, cases.bull].map((c) => fairValue(i, c)) as [number, number, number];
    expect(bear).toBeLessThan(base);
    expect(base).toBeLessThan(bull);
    const profile = company().profile;
    expect(setUp(company({ kind: "Fund" }), [], 1, 1).blocked).toBe("fund");
    expect(setUp(company({ profile: { ...profile, industry: "Banks - Diversified" } }), YEARS, 1, 1).blocked).toBe("bank");
    expect(setUp(company({ profile: { ...profile, sector: "Real Estate" } }), YEARS, 1, 1).blocked).toBe("property");
    expect(setUp(company({ snapshot: null }), YEARS, 1, 1).blocked).toBe("missing");
  });
  it("marks loss-making companies", () => {
    const result = setUp(company(), YEARS.map((y) => ({ ...y, lines: { ...y.lines, operatingIncome: -50 } })), 1, 1);
    expect(!result.blocked && result.setup.profitable).toBe(false);
  });
});

it("judges price against fair value", () => {
  expect(judge(75, 100)).toMatchObject({ view: "Looks undervalued", safety: 0.25, buyBelow: 80, tooGood: false });
  expect(judge(95, 100)?.view).toBe("Around fair value");
  expect(judge(120, 100)?.view).toBe("Looks overvalued");
  expect(judge(40, 100)?.tooGood).toBe(true);
  expect(judge(40, -5)).toBeNull();
});

it("works out ratios in one currency", () => {
  const get = (rate: number) => Object.fromEntries(ratios(company(), YEARS, rate).map((r) => [r.name, r.value]));
  expect(get(1)).toEqual({ "P/E": 20, "Forward P/E": 16, PEG: 1, "Price to sales": 2, "Price to book": 4, "EV/EBITDA": 11, "Free cash flow yield": 0.04 });
  expect(get(2)["P/E"]).toBe(10); // accounts in a currency worth twice as much
  const past = pastPE([year(2024, { eps: 2 }), year(2025, { eps: -1 })], [{ date: "2024-12-30", value: 30 }, { date: "2025-12-30", value: 40 }], 1);
  expect(past.map((p) => p.value)).toEqual([15, null]);
});
