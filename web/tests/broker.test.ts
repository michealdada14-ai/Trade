import { describe, expect, it } from "vitest";
import { fromCode, identify, parseCash, parsePositions, samePrice } from "@/lib/broker-parse";
import type { Match } from "@/lib/data/types";
import { type Facts, suggest } from "@/lib/engine/ideas";

const position = (over: object = {}) => ({ quantity: 2, currentPrice: 341, averagePricePaid: 300, instrument: { ticker: "BMEl_EQ", name: "B&M", isin: "X", currency: "GBX" }, walletImpact: { currency: "GBP", currentValue: 6.82, totalCost: 6, fxImpact: null }, ...over });
const m = (ticker: string): Match => ({ ticker, name: "", exchange: "", kind: "Company" });

describe("Trading 212", () => {
  it("reads holdings, turning pence into pounds", () => {
    expect(parsePositions([position(), position({ quantity: 0 })])).toEqual([{ code: "BMEl_EQ", name: "B&M", isin: "X", quantity: 2, price: 3.41, currency: "GBP", value: 6.82, cost: 6 }]);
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
  const good: Facts = { name: "A", ticker: "A", quality: 80, attractiveness: 70, serious: 0, price: 9, entry: 10 };
  it("suggests more only when both scores and the price are good, within the limit", () => {
    expect(suggest(good, 0.05, 1000)).toMatchObject({ label: "Consider more", room: expect.closeTo(30) });
    expect(suggest(good, 0, 1000).label).toBe("Consider");
    expect(suggest({ ...good, price: 11 }, 0.05, 1000).label).toBe("Wait for a lower price");
    expect(suggest({ ...good, entry: null }, 0.05, 1000).label).toBe("Keep watching");
    expect(suggest({ ...good, serious: 1 }, 0.05, 1000).label).toBe("Keep watching");
    expect(suggest(good, 0.09, 1000)).toMatchObject({ label: "Above your limit", room: null });
  });
  it("questions weak companies, and doesn't guess without scores", () => {
    expect(suggest({ ...good, quality: 20, attractiveness: 10, serious: 3 }, 0.09, 1000)).toMatchObject({ label: "Rethink", why: expect.stringContaining("3 serious warnings") });
    expect(suggest({ ...good, attractiveness: null }, 0.02, 1000).label).toBe("Not enough data");
  });
});
