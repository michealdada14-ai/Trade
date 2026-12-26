import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { type Alert, bundle, type Candidate, decide, isPushService, NEAR } from "@/lib/engine/alerts";

const c: Candidate = { ticker: "BHP", name: "BHP Group", currency: "USD", price: 100, limit: 98, kind: "watch", answer: "Don't buy yet" };
const at = (price: number, sent = {}, more: Partial<Candidate> = {}, today = "2026-12-28") => decide([{ ...c, price, ...more }], sent, today);

describe("price alerts", () => {
  it("speaks up when a price is close, then when it's reached, and not in between", () => {
    expect(at(110).alerts).toEqual([]);
    const near = at(100);
    expect(near.alerts[0]?.title).toBe("BHP Group is almost at the recommended price");
    expect(at(99.5, near.sent).alerts).toEqual([]);
    const met = at(97, near.sent);
    expect(met.alerts[0]).toMatchObject({ title: "BHP Group is at the recommended price", href: "/analyse/BHP" });
    expect(at(99, met.sent).alerts).toEqual([]); // drifting just above again isn't news
    expect(at(96, met.sent).alerts).toEqual([]);
  });
  it("starts again after the price has moved well away, or after three months", () => {
    const met = at(97).sent;
    const away = at(105, met).sent;
    expect(away).toEqual({});
    expect(at(97, away).alerts).toHaveLength(1);
    expect(at(97, met, {}, "2027-05-01").alerts).toHaveLength(1);
  });
  it("tells your own price, a find and a suspiciously cheap share apart", () => {
    expect(at(98, {}, { kind: "target" }).alerts[0]).toMatchObject({ key: "target:BHP", title: "BHP Group has reached your price", body: expect.stringContaining("Don't buy yet") });
    expect(at(90, {}, { kind: "idea" }).alerts[0]?.title).toBe("New find: BHP Group");
    expect(at(40, {}, { kind: "idea", cheap: true }).alerts[0]?.body).toContain("unusually cheap");
    expect(decide([{ ...c, price: 97 }, { ...c, price: 97, kind: "target" }], {}, "2026-12-28").alerts).toHaveLength(2);
    expect(at(98 / (1 - NEAR) + 0.01).alerts).toEqual([]);
    expect(at(0).alerts).toEqual([]);
  });
  it("combines a flood into one message", () => {
    const many: Alert[] = [1, 2, 3, 4].map((n) => ({ key: `${n}`, title: `A${n}`, body: "", href: "/" }));
    expect(bundle(many.slice(1))).toHaveLength(3);
    expect(bundle(many)).toEqual([{ key: "many", title: "4 price alerts", body: "A1. A2. A3. A4", href: "/alerts" }]);
  });
  it("only sends to real notification services", () => {
    for (const ok of ["https://web.push.apple.com/abc", "https://fcm.googleapis.com/fcm/send/x", "https://updates.push.services.mozilla.com/wpush/v2/x"]) expect(isPushService(ok), ok).toBe(true);
    for (const bad of ["http://web.push.apple.com/x", "https://web.push.apple.com.evil.com/x", "https://evilpush.apple.com.co", "https://169.254.169.254/", "https://web.push.apple.com:8443/x", "nonsense"]) expect(isPushService(bad), bad).toBe(false);
  });
  it("runs within the free plan's 5,000 runs a month", () => {
    const { schedules } = JSON.parse(readFileSync("vercel.json", "utf8")) as { schedules: Record<string, { schedule: string }> };
    expect(schedules["price-alerts"]?.schedule).toBe("10 8-21 * * 1-5");
  });
});
