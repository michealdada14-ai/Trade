import { describe, expect, it } from "vitest";
import { fromCode, identify, parseCash, parseDividends, parseMovements, parsePositions, parseTrades, samePrice } from "@/lib/broker-parse";
import type { Match } from "@/lib/data/types";
import { fromTyped, money, show, typed } from "@/lib/format";
import { callOf, averageAfter, type Facts, type Position, positionOf, suggest } from "@/lib/engine/ideas";

const position = (over: object = {}) => ({ quantity: 2, currentPrice: 341, averagePricePaid: 300, instrument: { ticker: "BMEl_EQ", name: "B&M", isin: "X", currency: "GBX" }, walletImpact: { currency: "GBP", currentValue: 6.82, totalCost: 6, fxImpact: null }, ...over });
const m = (ticker: string): Match => ({ ticker, name: "", exchange: "", kind: "Company" });

describe("Trading 212", () => {
  it("reads holdings, turning pence into pounds", () => {
    expect(parsePositions([position(), position({ quantity: 0 })])).toEqual([{ code: "BMEl_EQ", name: "B&M", isin: "X", quantity: 2, price: 3.41, paid: 3, currency: "GBP", quotedIn: "GBX", value: 6.82, cost: 6 }]);
  });
  it("refuses an account in another currency, or a reply it doesn't recognise", () => {
    expect(() => parsePositions([position({ walletImpact: { currency: "EUR", currentValue: 1, totalCost: 1 } })])).toThrow("pounds");
    expect(() => parsePositions({ message: "no" })).toThrow();
  });
  it("counts all cash", () => expect(parseCash({ currency: "GBP", cash: { availableToTrade: 10, inPies: 2, reservedForOrders: null } })).toBe(12));
  it.each([["AAPL_US_EQ", "AAPL"], ["BRK_B_US_EQ", "BRK-B"], ["VUAGl_EQ", "VUAG.L"], ["SAPd_EQ", "SAP.DE"], ["SHOP_CA_EQ", "SHOP.TO"]])("%s is %s", (code, ticker) => expect(fromCode(code)).toBe(ticker));
  it("follows a company that changed its code, but keeps the right version of a fund", () => {
    expect(identify("YNDX", [m("NBIS")], false)).toBe("NBIS");
    expect(identify("VUAG.L", [m("VUAA.L")], true)).toBe("VUAG.L");
    expect(identify("OLD.L", [m("NEW.DE")], false)).toBeNull();
    expect(samePrice({ value: 100, currency: "GBP" }, { price: 104, currency: "GBP" })).toBe(true);
    expect(samePrice({ value: 100, currency: "USD" }, { price: 100, currency: "GBP" })).toBe(false);
  });
});

describe("suggestions", () => {
  const good: Facts = { name: "A", ticker: "A", quality: 80, attractiveness: 70, serious: 0, price: 9, entry: 10, currency: "USD" };
  const held: Position = { quantity: 4, paid: 12, pounds: 0.75, gain: -0.25 };
  it("suggests more only when both scores and the price are good, within the limit", () => {
    expect(suggest(good, 0.05, 1000, held)).toMatchObject({ label: "Consider more", room: expect.closeTo(30) });
    expect(suggest(good, 0, 1000).label).toBe("Consider");
    expect(suggest({ ...good, price: 11 }, 0.05, 1000).label).toBe("Wait for a lower price");
    expect(suggest({ ...good, entry: null }, 0.05, 1000).label).toBe("Keep watching");
    expect(suggest({ ...good, serious: 1 }, 0.05, 1000).label).toBe("Keep watching");
    expect(suggest(good, 0.09, 1000)).toMatchObject({ label: "Above your limit", room: null });
  });
  it("starts from your own position when you hold the share", () => {
    const dear = suggest({ ...good, price: 11 }, 0.05, 1000, held);
    expect(dear).toMatchObject({ label: "Hold", room: expect.closeTo(30), why: expect.stringContaining("lower your average") });
    expect(dear.why).toContain("$10.00 or less, about 10% below today");
    expect(suggest({ ...good, price: 11 }, 0.05, 1000, { ...held, paid: 8 }).why).toContain("raise your average");
    expect(suggest({ ...good, quality: 50 }, 0.05, 1000, held)).toMatchObject({ label: "Don't add yet", why: expect.stringContaining("only helps if the business recovers") });
    expect(suggest(good, 0.05, 1000).why).toContain("through your funds"); // held only inside a fund
    for (const f of [{ quality: 20, attractiveness: 10 }, { serious: 2 }, { quality: 50 }]) expect(suggest({ ...good, ...f }, 0.01, 1000, held).label).not.toMatch(/Consider|Hold/);
  });
  it("works out your new average", () => {
    expect(averageAfter(held, 27, 9)).toBeCloseTo((4 * 12 + 4 * 9) / 8); // £27 buys 4 shares at $9
    expect(averageAfter(held, 0, 9)).toBe(12);
    expect(averageAfter({ ...held, paid: null }, 27, 9)).toBeNull();
    const base = { ticker: "A", name: "A", kind: "Company" as const, quantity: 4, value: 27, cost: 36 };
    expect(positionOf({ ...base, each: { price: 9, paid: 11, quotedIn: "USD" } })).toMatchObject({ paid: 11, pounds: 0.75, gain: -0.25 });
    expect(positionOf({ ...base, each: { price: 9, paid: null, quotedIn: "USD" } })?.paid).toBeCloseTo(12);
    expect(positionOf({ ...base, value: null })).toBeNull();
  });
  it("questions weak companies, and doesn't guess without scores", () => {
    expect(suggest({ ...good, quality: 20, attractiveness: 10, serious: 3 }, 0.09, 1000)).toMatchObject({ label: "Rethink", why: expect.stringContaining("3 serious warnings") });
    expect(suggest({ ...good, attractiveness: null }, 0.02, 1000).label).toBe("Not enough data");
  });
});

describe("prices in pence", () => {
  it("shows pence for shares priced in pence, and pounds for the rest", () => {
    expect(money(3.41, "GBX")).toBe("341.00p");
    expect(money(12.3456, "GBX")).toBe("1,234.56p");
    expect(money(112.22, "GBP")).toBe("£112.22");
    expect(show(0.285, { kind: "perShare", currency: "GBP" })).toBe("28.50p");
  });
  it("reads a typed price in the same unit it's shown in", () => {
    expect(fromTyped(341, "GBX")).toBeCloseTo(3.41);
    expect(typed(3.41, "GBX")).toBe(341);
    expect(fromTyped(120, "USD")).toBe(120);
  });
});

describe("Trading 212 history", () => {
  const instrument = { ticker: "BMEl_EQ", name: "B&M", isin: "X", currency: "GBX" };
  const fill = { filledAt: "2026-05-01T10:00:00Z", price: 300, quantity: -5, type: "TRADE", walletImpact: { currency: "GBP", netValue: 15, realisedProfitLoss: 2 } };
  it("reads trades, skips orders that never went through, and counts any it can't read", () => {
    const read = parseTrades({ items: [{ order: { side: "SELL", instrument }, fill }, { order: { side: "BUY", instrument, status: "CANCELLED" } }, { order: {}, fill: {} }, { order: { side: "BUY", instrument }, fill: { ...fill, type: "STOCK_SPLIT" } }], nextPagePath: "https://elsewhere.example/x?limit=50&cursor=17" });
    expect(read).toMatchObject({ unread: 1, next: "cursor=17", items: [{ what: "Sold", quantity: 5, price: 3, quotedIn: "GBX", value: 15, profit: 2 }, { what: "Stock split" }] });
  });
  it("reads dividends, and takes withdrawals away", () => {
    expect(parseDividends({ items: [{ amount: 1.5, currency: "GBP", paidOn: "2026-06-01T00:00:00Z", instrument }], nextPagePath: null })).toEqual({ items: [{ date: "2026-06-01", name: "B&M", amount: 1.5, currency: "GBP" }], unread: 0, next: null });
    expect(parseMovements({ items: [], nextPagePath: "limit=50&cursor=ab-1&time=2025-01-02T03:04:05Z" }).next).toBe("cursor=ab-1&time=2025-01-02T03%3A04%3A05Z");
    const moves = parseMovements({ items: [{ amount: 100, currency: "GBP", dateTime: "2026-01-01T00:00:00Z", type: "DEPOSIT" }, { amount: 40, currency: "GBP", dateTime: "2026-01-02T00:00:00Z", type: "WITHDRAW" }] });
    expect(moves.items.map((m) => m.amount)).toEqual([100, -40]);
  });
});

describe("buy or don't buy", () => {
  const f = { name: "A", ticker: "A", quality: 80, attractiveness: 80, serious: 0, price: 10, entry: 12, currency: "USD" };
  const answer = (change: Partial<typeof f> | { entry: null }, weight = 0, owned = false) => { const facts = { ...f, ...change }; return callOf(suggest(facts, weight, 1000, owned ? { quantity: 1, paid: 9, pounds: 1, gain: 0 } : null), facts, owned); };
  it("gives a price only when price decides it", () => {
    expect(answer({})).toMatchObject({ answer: "Buy", price: 12 });
    expect(answer({}, 0.05, true)).toMatchObject({ answer: "Buy more", price: 12 });
    expect(answer({ price: 15 })).toMatchObject({ answer: "Don't buy yet", price: 12, priceNote: expect.stringContaining("20%") });
    expect(answer({ price: 15 }, 0.05, true)).toMatchObject({ answer: "Don't buy more yet", means: expect.stringContaining("Keep what you have") });
    expect(answer({ price: 30 }).priceNote).toContain("may never get there");
    expect(answer({ attractiveness: 45 })).toMatchObject({ answer: "Don't buy yet", price: null });
    expect(answer({ entry: null })).toMatchObject({ answer: "Don't buy yet", price: null });
    expect(answer({ quality: 45 })).toMatchObject({ answer: "Don't buy", price: null, priceNote: expect.stringContaining("business is") });
    expect(answer({ serious: 2 }, 0.05, true)).toMatchObject({ answer: "Don't buy more", price: null, priceNote: expect.stringContaining("warnings are") });
    expect(answer({ quality: 20, attractiveness: 20 })).toMatchObject({ answer: "Don't buy", price: null });
    expect(answer({}, 0.2, true)).toMatchObject({ answer: "Don't buy more", priceNote: expect.stringContaining("already hold") });
  });
});
