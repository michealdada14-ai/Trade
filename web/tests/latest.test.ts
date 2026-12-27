import { describe, expect, it } from "vitest";
import { parseLatest } from "@/lib/data/yahoo-parse";
import { advise, choose, type Period, type Raw, type Situation, summarise } from "@/lib/engine/latest";

const p = (end: string, revenue: number | null, profit: number | null = null, cash: number | null = null, shares: number | null = null): Period => ({ end, revenue, profit, cash, shares });
const raw = (r: Partial<Raw>): Raw => ({ currency: "GBP", quarters: [], trailing: [], annual: [], surprises: [], ...r });
const money = (v: number) => `£${v}`;
const years = [p("2025-03-31", 100, 10), p("2026-03-31", 110, 11)];

describe("which figures are compared", () => {
  it("prefers the same quarter a year earlier", () => expect(choose(raw({ quarters: [p("2025-09-30", 50), p("2026-06-30", 70), p("2026-09-30", 80)], annual: [p("2025-12-31", 200)] }))).toMatchObject({ kind: "quarter", before: { end: "2025-09-30" } }));
  it("ignores old quarters and uses the last 12 months", () => expect(choose(raw({ quarters: [p("2023-03-31", 1), p("2024-03-31", 2)], trailing: [p("2026-09-30", 120)], annual: years }))).toMatchObject({ kind: "twelve", now: { revenue: 120 }, before: { end: "2026-03-31" } }));
  it("falls back to whole years, then gives up", () => {
    expect(choose(raw({ trailing: [p("2026-03-31", 110)], annual: years }))?.kind).toBe("year");
    expect(choose(raw({ annual: [years[0]!] }))).toBeNull();
  });
});

describe("the summary", () => {
  const two = (a: Period, b: Period, surprises: Raw["surprises"] = []) => summarise(raw({ quarters: [a, b], surprises }), money)!;
  it("calls clear growth good, in plain words", () => {
    const s = two(p("2025-09-30", 100, 10, 12, 50), p("2026-09-30", 130, 20, 25, 50), [{ end: "2026-09-30", actual: 1.2, estimate: 1 }]);
    expect(s.verdict).toBe("good");
    expect(s.lines.map((l) => l.text).join(" ")).toContain("Sales were £130, up 30% on the same three months a year earlier.");
    expect(s.lines.at(-1)?.text).toBe("Profit per share was 20% better than analysts expected.");
  });
  it("never calls a loss good, and handles losses both ways", () => {
    const s = two(p("2025-09-30", 50, -20, -10, 100), p("2026-09-30", 200, -4, 30, 150));
    expect(s.verdict).toBe("mixed");
    expect(s.lines.map((l) => l.text)).toContain("It lost £4, less than the £20 before.");
    expect(s.lines.map((l) => l.text)).toContain("There are 50% more shares than before.");
  });
  it("calls falling sales and profit weak", () => expect(two(p("2025-09-30", 100, 10), p("2026-09-30", 80, -2)).verdict).toBe("weak"));
});

describe("what to do", () => {
  const base: Situation = { verdict: "good", kind: "quarter", checks: 4, owned: false, tone: "yes", unknown: false, full: false, part: null, price: null, cheap: false };
  it("follows the site's rules and lets results confirm or weaken them", () => {
    expect(advise(base)).toMatchObject({ action: "Consider buying", sure: 8 });
    expect(advise({ ...base, verdict: "weak" })).toMatchObject({ action: "Wait for the next results" });
    expect(advise({ ...base, tone: "wait", price: "100p" }).why).toContain("100p or less");
    expect(advise({ ...base, tone: "no" })).toMatchObject({ action: "Don't buy", sure: 5 });
  });
  it("respects what you own", () => {
    expect(advise({ ...base, owned: true, part: "sell", verdict: "weak" })).toMatchObject({ action: "Consider selling", sure: 8 });
    expect(advise({ ...base, owned: true, part: "sell" })).toMatchObject({ action: "Consider selling", sure: 4 });
    expect(advise({ ...base, owned: true, full: true }).action).toBe("Hold, don't add");
    expect(advise({ ...base, owned: true, tone: "wait", verdict: "weak" }).action).toBe("Hold, but check your reasons");
  });
  it("is less sure with old or missing figures, and says nothing rather than guess", () => {
    expect(advise({ ...base, kind: "twelve", checks: 2, cheap: true }).sure).toBe(4);
    expect(advise({ ...base, unknown: true })).toMatchObject({ action: "No recommendation", sure: null });
  });
});

it("reads Yahoo's figures, adding the newest quarter", () => {
  const series = (type: string, asOfDate: string, value: number) => ({ meta: { type: [type] }, [type]: [{ asOfDate, currencyCode: "USD", reportedValue: { raw: value } }] });
  const got = parseLatest([{ timeseries: { result: [series("quarterlyOperatingRevenue", "2026-07-31", 9), series("quarterlyNetIncome", "2026-07-31", 2)] } }, {}, {}], { quoteSummary: { result: [{
    incomeStatementHistoryQuarterly: { incomeStatementHistory: [{ endDate: { fmt: "2026-10-31" }, totalRevenue: { raw: 12 }, netIncome: { raw: 3 } }, { endDate: { fmt: "2026-07-26" }, totalRevenue: { raw: 8 }, netIncome: { raw: 0 } }] },
    earningsHistory: { history: [{ quarter: { fmt: "2026-10-31" }, epsActual: { raw: 2 }, epsEstimate: { raw: 1 } }] },
  }] } });
  expect(got.quarters.map((q) => [q.end, q.revenue, q.profit])).toEqual([["2026-07-31", 9, 2], ["2026-10-31", 12, 3]]);
  expect(got.surprises).toHaveLength(1);
});
