import { describe, expect, it } from "vitest";
import { type AnalystReport, Book, costOf, EMPTY, keyFor, mostFor, PER_DAY, type Reply, reserve, savedFor, settle, spentIn, unmatched } from "@/lib/engine/book";

const NOW = new Date("2026-12-26T12:00:00Z");
const run = (id: string, most = 0.2, key = id) => ({ id, key, most });
const reply: Reply = { answer: "Sales grew 14.2% to $1,234m in 2025.", strengths: [{ text: "Margin is 31%.", source: "Measures" }], concerns: [], watch: [], missing: "" };
const report = (id: string, key = id): AnalystReport => ({ id, key, at: NOW.toISOString(), ticker: "A", name: "A", mode: "quick", question: "Q", reply, unmatched: [], cost: 0.01 });

describe("analyst spending", () => {
  it("prices a request, and never underestimates the most it could cost", () => {
    expect(costOf("quick", 1e6, 1e6)).toBeCloseTo(0.6);
    expect(costOf("deep", 8000, 3000)).toBeCloseTo(0.092);
    expect(mostFor("deep", 24_000)).toBeGreaterThan(costOf("deep", 24_000 / 3, 8000));
  });
  it("sets the full cost aside, then swaps in the real one", () => {
    const held = reserve(EMPTY, run("1"), 1, NOW);
    expect(spentIn(held, "2026-12")).toBeCloseTo(0.2);
    const paid = settle(held, "1", 0.05, report("1"));
    expect(spentIn(paid, "2026-12")).toBeCloseTo(0.05);
    expect(paid.reports).toHaveLength(1);
    expect(Book.parse(JSON.parse(JSON.stringify(paid)))).toEqual(paid);
  });
  it("refuses anything that could pass the monthly limit, including two at once", () => {
    const one = reserve(EMPTY, run("1", 0.6), 1, NOW);
    expect(() => reserve(one, run("2", 0.6), 1, NOW)).toThrow("monthly limit");
    expect(() => reserve(EMPTY, run("1", 0.01), 0, NOW)).toThrow("monthly limit");
    expect(reserve(one, run("2", 0.6), 1, new Date("2027-01-01T00:00:00Z")).runs).toHaveLength(2);
  });
  it("refuses the same question while it's being answered, and too many in a day", () => {
    const one = reserve(EMPTY, run("1", 0.01, "k"), 1, NOW);
    expect(() => reserve(one, run("2", 0.01, "k"), 1, NOW)).toThrow("already being answered");
    expect(() => reserve(settle(one, "1", 0.01), run("2", 0.01, "k"), 1, NOW)).not.toThrow();
    let full = EMPTY;
    for (let i = 0; i < PER_DAY; i++) full = reserve(full, run(String(i), 0), 1, NOW);
    expect(() => reserve(full, run("x", 0), 1, NOW)).toThrow("today's limit");
  });
  it("finds a saved answer however it's typed, and replaces it when asked again", () => {
    expect(keyFor("NVDA", "quick", "Is it  GOOD?")).toBe(keyFor("NVDA", "quick", "is it good"));
    expect(keyFor("NVDA", "quick", "is it good")).not.toBe(keyFor("NVDA", "deep", "is it good"));
    const twice = settle(settle(EMPTY, "1", 0, report("1", "k")), "2", 0, report("2", "k"));
    expect(twice.reports.map((r) => r.id)).toEqual(["2"]);
    expect(savedFor(twice, "k")?.id).toBe("2");
  });
});

describe("figures in an answer", () => {
  it("accepts rounding and years, and flags anything that wasn't supplied", () => {
    expect(unmatched(reply, "growth 14.2%, sales 1234, margin 30.8%")).toEqual([]);
    expect(unmatched(reply, "growth 12.0%, sales 1234, margin 30.8%")).toEqual(["14.2"]);
  });
});
