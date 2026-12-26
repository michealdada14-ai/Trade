import { describe, expect, it } from "vitest";
import { decideParts } from "@/lib/engine/alerts";
import { callOf, type Facts, type Position, ratingOf, suggest } from "@/lib/engine/ideas";
import { junk, UNSCORED, withoutJunk } from "@/lib/engine/junk";
import { partWith } from "@/lib/engine/part";

const good: Facts = { name: "A", ticker: "A", quality: 80, attractiveness: 80, serious: 0, price: 10, entry: 12, currency: "USD" };
const held: Position = { quantity: 10, paid: 20, pounds: 1, gain: -0.5 };

describe("rating out of 10", () => {
  const rate = (f: Facts, weight = 0, position: Position | null = null) => { const idea = suggest(f, weight, 1000, position); const call = callOf(idea, f, Boolean(position)); return { tone: call.tone, rating: ratingOf(call, f, idea.label) }; };
  it("always agrees with the buy or don't buy answer", () => {
    for (const quality of [null, 10, 45, 60, 90]) for (const attractiveness of [null, 10, 45, 60, 90]) for (const serious of [0, 1, 4]) for (const entry of [null, 5, 8, 9.5, 12]) for (const weight of [0, 0.05, 0.2]) for (const position of [null, held]) {
      const { tone, rating } = rate({ ...good, quality, attractiveness, serious, entry }, weight, position);
      if (rating === null) { expect(quality === null || attractiveness === null).toBe(true); continue; }
      const [low, high] = { yes: [8, 9], wait: [5, 7], no: [1, 4] }[tone] as [number, number];
      expect(rating).toBeGreaterThanOrEqual(low); expect(rating).toBeLessThanOrEqual(high);
    }
  });
  it("falls as the price gets further from the recommended one, and is wary of a price that looks too good", () => {
    expect([9.5, 8, 5].map((entry) => rate({ ...good, entry }).rating)).toEqual([7, 6, 5]);
    expect([rate(good).rating, rate({ ...good, cheap: true }).rating]).toEqual([9, 8]);
  });
});

describe("time to part", () => {
  const weak = { ...good, quality: 20, attractiveness: 15, serious: 3 };
  it("needs a weak business, a weak price score and serious warnings before it mentions selling", () => {
    expect(partWith(weak, 0.05, 1000, held)).toMatchObject({ level: "sell" });
    expect(partWith({ ...weak, serious: 1 }, 0.05, 1000, held)?.level).toBe("review");
    expect(partWith({ ...weak, attractiveness: 60 }, 0.05, 1000, held)?.level).toBe("review");
  });
  it("never suggests selling only because the price fell or figures are missing", () => {
    expect(partWith({ ...good, price: 1 }, 0.05, 1000, held)).toBeNull();
    expect(partWith({ ...good, quality: null }, 0.05, 1000, held)).toBeNull();
  });
  it("trims back to the limit, but never more than you hold directly", () => {
    expect(partWith(good, 0.1, 1000, held)).toMatchObject({ level: "trim", amount: expect.closeTo(20) });
    expect(partWith(good, 0.5, 1000, held)?.amount).toBe(100);
  });
  it("notices a business that has got worse, and a price far above fair value", () => {
    expect(partWith({ ...good, quality: 58 }, 0.05, 1000, held, { qualityThen: 80 })?.why).toContain("was 80");
    expect(partWith({ ...good, attractiveness: 30 }, 0.05, 1000, held, { fair: 4 })?.level).toBe("review");
    expect(partWith({ ...good, attractiveness: 30 }, 0.05, 1000, held, { fair: 8 })).toBeNull();
  });
  it("sends one alert, then another only if it gets more serious", () => {
    const at = (f: Facts, weight = 0.05) => { const part = partWith(f, weight, 1000, held); return part ? [{ ticker: "A", weight, part }] : []; };
    const first = decideParts(at({ ...weak, serious: 1 }), {}, "2026-12-01");
    expect(first.alerts).toHaveLength(1);
    expect(decideParts(at({ ...weak, serious: 1 }), first.sent, "2026-12-02").alerts).toEqual([]);
    expect(decideParts(at(weak), first.sent, "2026-12-03").alerts[0]).toMatchObject({ title: "Think about selling A", href: "/suggestions#part" });
    expect(decideParts(at(good, 0.085), {}, "2026-12-01").alerts).toEqual([]);
  });
});

describe("junk filter", () => {
  it("applies to every search, and never loosens what you asked for", () => {
    expect(withoutJunk({ market: "both" })).toEqual({ market: "both", minSize: 1e8, minMargin: 0 });
    expect(withoutJunk({ market: "UK", minSize: 5e9, minMargin: 20 })).toEqual({ market: "UK", minSize: 5e9, minMargin: 20 });
  });
  it("says why something was left out", () => {
    expect(junk(good)).toBeNull();
    expect(junk({ ...good, quality: 40 })).toContain("40");
    expect(junk({ ...good, serious: 1 })).toBe("1 serious warning");
    expect(junk({ ...good, attractiveness: null })).toBe(UNSCORED);
  });
});
