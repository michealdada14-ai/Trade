import { describe, expect, it } from "vitest";
import type { FinancialYear } from "@/lib/data/types";
import { isBank } from "@/lib/engine/metrics";
import { decide } from "@/lib/engine/alerts";
import { pick, riskOf, viewOf } from "@/lib/engine/safety";
import { EACH_RUN, interleave, kindOf, type Listing, nextUp, NO_SEARCH, pickFunds, record } from "@/lib/engine/search";

const steady = { size: 50e9, fall: -0.25, years: 5, warnings: 0, pays: 0.03 };
const find = (ticker: string, rating = 8, price = 90) => ({ ticker, name: ticker, currency: "GBP", price, limit: 100, rating, cheap: false });

describe("the background search", () => {
  it("takes companies from each market in turn, once each", () => expect(interleave([["A", "B", "C"], ["X", "A"]])).toEqual(["A", "X", "B", "C"]));
  it("checks the next in line, then the oldest finds again", () => {
    const s = { ...NO_SEARCH, queue: Array.from({ length: 30 }, (_, i) => `Q${i}`), finds: ["1", "3", "2"].map((d) => ({ ...find(`F${d}`), since: d, at: d, facts: steady })) };
    expect(nextUp(s).slice(EACH_RUN)).toEqual(["F1", "F2", "F3"]);
  });
  it("adds buys, drops ones that no longer pass and keeps ones that didn't load", () => {
    const s = record(NO_SEARCH, [{ ticker: "A", find: find("A") }, { ticker: "B", find: find("B", 9) }, { ticker: "C", find: null }], "2026-12-01");
    expect(s.finds.map((f) => f.ticker)).toEqual(["B", "A"]);
    const later = record(s, [{ ticker: "B", find: null }], "2026-12-02");
    expect(later.finds).toMatchObject([{ ticker: "A", at: "2026-12-01" }]);
    expect(record(s, [{ ticker: "A", find: find("A") }], "2026-12-03").finds.find((f) => f.ticker === "A")).toMatchObject({ since: "2026-12-01", at: "2026-12-03" });
  });
  it("never sends finds to your phone", () => {
    const idea = { ticker: "A", name: "A", currency: "GBP", price: 90, limit: 100, answer: "Buy" };
    expect(decide([{ ...idea, kind: "idea" }], {}, "2026-12-01").alerts[0]?.quiet).toBe(true);
    expect(decide([{ ...idea, kind: "watch" }], {}, "2026-12-01").alerts[0]?.quiet).toBeUndefined();
  });
});

describe("funds", () => {
  it("recognises plain whole-market funds and nothing else", () => {
    expect(kindOf("Vanguard FTSE All-World UCITS ETF USD Accumulation")).toBe("world");
    expect(kindOf("Vanguard FTSE Developed World UCITS ETF USD Accumulation")).toBe("developed");
    expect(kindOf("iShares Core MSCI World UCITS ETF USD (Acc)")).toBe("developed");
    expect(kindOf("Vanguard S&P 500 UCITS ETF USD Accumulation")).toBe("us");
    expect(kindOf("iShares MSCI World Small Cap UCITS ETF USD (Acc)")).toBe("small");
    expect(kindOf("iShares Core MSCI EM IMI UCITS ETF USD (Acc)")).toBe("emerging");
    for (const name of ["iShares S&P 500 Information Technology Sector UCITS ETF", "iShares S&P 500 EUR Hedged UCITS ETF (Acc)", "WisdomTree S&P 500 3x Daily Leveraged", "Xtrackers MSCI World ex USA UCITS ETF 1C", "Vanguard FTSE All-World High Dividend Yield UCITS ETF", "Vanguard UK Gilt UCITS ETF", "Leverage Shares 3x NVIDIA ETP"]) expect(kindOf(name), name).toBeNull();
  });
  it("keeps the cheapest that are big, established and in pounds, one version of each", () => {
    const fund = (ticker: string, more: Partial<Listing> = {}): Listing => ({ ticker, name: "X S&P 500 UCITS ETF", currency: "GBP", fee: 0.07, size: 5e9, since: 2015, ...more });
    const picked = pickFunds([fund("DEAR", { fee: 0.3, size: 6e9 }), fund("OK"), fund("ACC", { name: "X S&P 500 UCITS ETF Acc" }), fund("NEW", { since: 2025, size: 7e9, fee: 0.01 }), fund("TINY", { size: 1e8, fee: 0.01 }), fund("USD", { currency: "USD", fee: 0.01, size: 8e9 }), fund("UNKNOWN", { fee: null, size: 9e9 })], 2026);
    expect(picked.map((f) => f.ticker)).toEqual(["ACC", "DEAR"]);
  });
});

describe("companies that hold customers' money", () => {
  const at = (lines: Partial<FinancialYear["lines"]>) => [{ lines }] as unknown as FinancialYear[];
  it("are treated like banks, using Wise's 2026 accounts", () => expect(isBank("Information Technology Services", at({ revenue: 2699.7e6, totalAssets: 33259.8e6, totalLiabilities: 31334.6e6 }))).toBe(true));
  it("leaves out PayPal, whose own business is much larger next to its balances", () => expect(isBank("Credit Services", at({ revenue: 33172e6, totalAssets: 80173e6, totalLiabilities: 59917e6 }))).toBe(false));
  it("needs the figures to say so", () => { expect(isBank("Software", at({ revenue: null, totalAssets: null, totalLiabilities: null }))).toBe(false); expect(isBank("Banks - Regional", [])).toBe(true); });
});

describe("choosing which finds to see", () => {
  const all = [
    { ...find("RISKY.L"), cheap: true, cycles: true, facts: { size: 3e8, fall: -0.7, years: 5, warnings: 4, pays: 0 } },
    { ...find("MID"), facts: { size: 5e9, fall: -0.45, years: 5, warnings: 2, pays: 0.05 } },
    { ...find("STEADY.L"), facts: steady }, find("OLD"),
  ];
  it("says how risky each is, and why", () => {
    expect(all.map((f) => riskOf(f)?.level)).toEqual(["higher", "medium", "lower", undefined]);
    expect(riskOf(all[2]!)).toMatchObject({ points: 0, bad: [], good: ["a large company", "its worst fall was 25%", "no warnings"] });
    expect(riskOf({ cheap: false, facts: { ...steady, size: null, years: 1 } })?.level).toBe("higher"); // unknown never counts as safe
    expect(riskOf({ cheap: true, facts: steady })?.level).toBe("medium");
    expect(riskOf({ cheap: false, facts: { ...steady, fall: -0.59 } })?.level).toBe("medium");
  });
  it("filters and sorts", () => {
    const seen = (v: string) => pick(all, viewOf(v)).map((f) => f.ticker);
    expect(seen("safest")).toEqual(["STEADY.L", "MID"]);
    expect(seen("large")).toEqual(["STEADY.L"]);
    expect(seen("income")).toEqual(["MID", "STEADY.L"]);
    expect(seen("uk")).toEqual(["RISKY.L", "STEADY.L"]);
    expect(seen("us")).toEqual(["MID", "OLD"]);
    expect(seen("nonsense")).toHaveLength(4);
  });
  it("catches up finds saved before risk was noted", () => expect(nextUp({ ...NO_SEARCH, finds: all.map((f) => ({ ...f, since: "1", at: "1" })) })[0]).toBe("OLD"));
});
