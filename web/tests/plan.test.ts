import { describe, expect, it } from "vitest";
import { againstFund, buyingCost, type Choice, grow, paidInSince, priceOn, splitMoney, taxYear, worstFall } from "@/lib/engine/plan";
import { confirm, isDue, NO_REASONS, Reasons, write } from "@/lib/engine/reasons";
import { add, EMPTY_LEDGER, since } from "@/lib/engine/record";

const p = (date: string, value: number) => ({ date, value });
const gbp = (date: string, what: string, amount: number) => ({ date, what, amount, currency: "GBP" });
const choice = (ticker: string, room: number): Choice => ({ ticker, name: ticker, room, why: "", fee: 0 });

describe("next investment", () => {
  it("fills funds first, and uses companies only for what's left", () => {
    expect(splitMoney(100, 700, 300, 0.8, [choice("A", 500)])).toEqual({ fund: 100, companies: [], reason: "funds first" });
    expect(splitMoney(100, 900, 100, 0.8, [])).toMatchObject({ fund: 100, reason: "none ready" });
    expect(splitMoney(100, 900, 100, 0.8, [choice("A", 500)])).toMatchObject({ fund: 50, companies: [{ amount: 50 }] }); // never more than half in one company
    expect(splitMoney(500, 900, 100, 0.8, [choice("A", 500)])).toMatchObject({ fund: 300, companies: [{ amount: 200 }] }); // 20% of 1,500 is 300, and 100 is already there
  });
  it("never goes over a company's limit, and always adds up", () => {
    const s = splitMoney(1000, 9000, 0, 0.8, [choice("A", 40), choice("B", 5), choice("C", 300), choice("D", 2000), choice("E", 2000)]);
    expect(s.companies.map((c) => [c.choice.ticker, c.amount])).toEqual([["D", 500], ["C", 300], ["A", 40]]);
    expect(s.fund + s.companies.reduce((n, c) => n + c.amount, 0)).toBe(1000);
    for (const amount of [1, 15, 33.33, 100, 999.99]) { const x = splitMoney(amount, 900, 100, 0.7, [choice("A", 60), choice("B", 45)]); expect(x.fund + x.companies.reduce((n, c) => n + c.amount, 0)).toBeCloseTo(amount); expect(x.fund).toBeGreaterThanOrEqual(0); }
  });
  it("knows the tax year", () => {
    expect([taxYear("2026-04-05"), taxYear("2026-04-06"), taxYear("2026-12-26")]).toEqual(["2025-04-06", "2026-04-06", "2026-04-06"]);
    expect(paidInSince([gbp("2026-04-05", "Deposit", 5), gbp("2026-05-01", "Deposit", 10), gbp("2026-06-01", "Withdrawal", -3), gbp("2026-06-01", "Interest", 2)], "2026-04-06")).toBe(10);
  });
  it("counts the cost of buying", () => expect([buyingCost("USD", "NVDA"), buyingCost("GBX", "TSCO.L"), buyingCost("EUR", "SAP.DE")]).toEqual([0.0015, 0.005, 0.0015]));
  it("grows money each month", () => {
    expect(grow(1000, 0, 10, 0.05)).toBeCloseTo(1000 * 1.05 ** 10);
    expect(grow(0, 100, 1, 0)).toBe(1200);
    expect(grow(0, 100, 1, 0.12)).toBeCloseTo(1264.64, 1);
  });
});

describe("you against the fund", () => {
  const fund = [p("2025-01-01", 50), p("2025-06-01", 100), p("2025-12-01", 125)];
  const moves = [gbp("2025-06-02", "Deposit", 100), gbp("2025-01-01", "Deposit", 100), gbp("2025-07-01", "Interest", 1), gbp("2025-12-01", "Withdrawal", -25)];
  it("puts each deposit in the fund on its own day", () => {
    expect(againstFund(moves, fund, { value: 150, cost: 170, cash: 6, earned: 1 })).toEqual({ paidIn: 175, yours: 156, fund: 350, since: "2025-01-01" }); // 2 + 1 - 0.2 units at 125
  });
  it("says nothing rather than guess when deposits are missing", () => {
    expect(againstFund(moves, fund, { value: 900, cost: 800, cash: 0, earned: 0 })).toBe("incomplete");
    expect(againstFund([gbp("2020-01-01", "Deposit", 100)], fund, { value: 100, cost: 100, cash: 0, earned: 0 })).toBe("incomplete");
    expect(againstFund([], fund, { value: 1, cost: 1, cash: 0, earned: 0 })).toBeNull();
  });
  it("finds the worst fall and the recovery", () => {
    expect(worstFall([p("a", 100), p("b", 80), p("c", 90), p("d", 60), p("e", 110), p("f", 100)])).toEqual({ size: expect.closeTo(-0.4), from: "a", to: "d", back: "e" });
    expect(worstFall([p("a", 100), p("b", 50)])?.back).toBeNull();
    expect(worstFall([p("a", 1), p("b", 2)])).toBeNull();
  });
  it("uses the last price before a weekend", () => expect([priceOn(fund, "2025-06-03"), priceOn(fund, "2024-01-01")]).toEqual([100, null]));
});

describe("reasons", () => {
  const first = { ticker: "A", name: "A", quotedIn: "USD", why: "Growing", wrong: "Sales fall", written: "2026-01-01", then: { price: 10, quality: 60, attractiveness: 50 } };
  it("keeps the first price and every earlier reason", () => {
    const again = write(write(NO_REASONS, first), { ...first, why: "It'll come back", written: "2026-03-01", then: { price: 4, quality: 20, attractiveness: 10 } });
    expect(again.list).toMatchObject([{ why: "It'll come back", written: "2026-01-01", checked: "2026-03-01", then: { price: 10 }, before: [{ why: "Growing", until: "2026-03-01" }] }]);
    expect(Reasons.parse(JSON.parse(JSON.stringify(again)))).toEqual(again);
  });
  it("asks again after six months", () => {
    const s = write(NO_REASONS, first);
    const [r] = s.list;
    expect(r && [isDue(r, "2026-06-01"), isDue(r, "2026-07-10")]).toEqual([false, true]);
    expect(confirm(s, "A", "2026-07-10").list[0]).toMatchObject({ checked: "2026-07-10", before: [] });
  });
});

describe("track record", () => {
  const seen = (label: string) => [{ ticker: "A", name: "A", label }];
  it("adds a line only when a suggestion changes", () => {
    const one = add(EMPTY_LEDGER, seen("Hold"), "2026-01-01");
    expect(one.list).toHaveLength(1);
    expect(add(one, seen("Hold"), "2026-09-01")).toBe(one);
    expect(add(one, seen("Consider more"), "2026-01-10")).toBe(one);
    expect(add(one, seen("Consider more"), "2026-02-10").list).toHaveLength(2);
    expect(add(EMPTY_LEDGER, seen("Not enough data"), "2026-01-01")).toBe(EMPTY_LEDGER);
  });
  it("measures growth in pounds", () => {
    expect(since([p("2026-01-01", 10), p("2026-06-01", 20)], [p("2026-01-01", 0.8), p("2026-06-01", 0.6)], "2026-01-03")).toBeCloseTo(0.5);
    expect(since([p("2026-01-05", 10)], null, "2026-01-01")).toBeNull();
  });
});
