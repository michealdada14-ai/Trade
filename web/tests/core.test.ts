import { beforeEach, describe, expect, it, vi } from "vitest";
import { visits } from "@/lib/browser-store";
import { clearFailures, isBlocked, recordFailure } from "@/lib/auth/limit";
import { isAway } from "@/lib/auth/lock";
import { createToken, isConfigured, isRecent, passwordMatches, renewToken, safePath, setupProblem, tokenIsValid } from "@/lib/auth/session";
import { attention, type Holding, pastValue, readHoldings, summarise } from "@/lib/portfolio";

const PASSWORD = "a long test password";
beforeEach(() => vi.stubEnv("APP_PASSWORD", PASSWORD));

describe("private access", () => {
  it("accepts only the right password and genuine sessions", () => {
    expect(passwordMatches(PASSWORD)).toBe(true);
    expect(passwordMatches(PASSWORD + "x")).toBe(false);
    const token = createToken();
    expect(tokenIsValid(token)).toBe(true);
    const [expires, started, nonce, signature] = token.split(".");
    for (const bad of [undefined, "", "a.b.c", `${Number(expires) + 1}.${started}.${nonce}.${signature}`, `${expires}.${Number(started) + 1}.${nonce}.${signature}`, `${token}.x`, `${expires}.${nonce}.${signature}`]) expect(tokenIsValid(bad)).toBe(false);
  });
  it("expires sessions, and changing the password ends them", () => {
    const token = createToken();
    vi.stubEnv("APP_PASSWORD", "a different password");
    expect(tokenIsValid(token)).toBe(false);
  });
  it("runs out two minutes after the page stops renewing it, and after twelve hours whatever happens", () => {
    const minute = 60_000;
    const token = createToken(0);
    expect(tokenIsValid(token, 1.9 * minute)).toBe(true);
    expect(tokenIsValid(token, 2 * minute)).toBe(false);
    expect(renewToken(token, 2 * minute)).toBeNull();
    let kept: string | null = token;
    let now = 0;
    while (kept) { now += minute; kept = renewToken(kept, now); }
    expect(now).toBe(12 * 60 * minute);
  });
  it("only skips the password for five minutes after a login, however often it's renewed", () => {
    const minute = 60_000;
    let token = createToken(0);
    for (let now = minute; now < 5 * minute; now += minute) { token = renewToken(token, now) ?? ""; expect(isRecent(token, now)).toBe(true); }
    expect(tokenIsValid(token, 5 * minute)).toBe(true);
    expect(isRecent(token, 5 * minute)).toBe(false);
  });
  it("knows when the page was left too long ago, or closed", () => {
    expect(isAway(undefined)).toBe(false);
    expect(isAway("5000", 4999)).toBe(false);
    for (const [away, now] of [["5000", 5000], ["0", 1], ["", 1], ["rubbish", 1]] as const) expect(isAway(away, now)).toBe(true);
  });
  it("stays locked when the password is missing or short", () => {
    for (const weak of ["", "short"]) {
      vi.stubEnv("APP_PASSWORD", weak);
      expect(isConfigured()).toBe(false);
      expect(setupProblem()).toBe(weak ? "short" : "missing");
      expect(passwordMatches(weak)).toBe(false);
    }
  });
  it("only redirects inside the site", () => {
    expect(safePath("/analyse/TSCO.L?x=1")).toBe("/analyse/TSCO.L?x=1");
    for (const bad of ["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", undefined]) expect(safePath(bad)).toBe("/");
  });
  it("blocks after five failures, then lets you back in", () => {
    for (let i = 0; i < 5; i++) { expect(isBlocked("v", 0)).toBe(false); recordFailure("v", 0); }
    expect(isBlocked("v", 1)).toBe(true);
    expect(isBlocked("other", 1)).toBe(false);
    expect(isBlocked("v", 16 * 60_000)).toBe(false);
    clearFailures("v");
  });
});

describe("portfolio", () => {
  const own = (ticker: string, value: number | null, cost: number | null, kind: Holding["kind"] = "Company"): Holding => ({ ticker, name: ticker, kind, quantity: 1, value, cost });
  it("adds up and flags large and falling positions", () => {
    const holdings = [own("FUND", 8000, 6000, "Fund"), own("BIG", 1500, 1000), own("DOWN", 500, 1000)];
    const s = summarise(holdings);
    expect(s).toMatchObject({ total: 10_000, gain: 2000, gainPercent: 0.25, missing: 0 });
    expect(s.rows.map((r) => r.weight)).toEqual([0.8, 0.15, 0.05]);
    expect(attention(holdings).map((n) => n.title)).toEqual(["BIG is a large position", "DOWN is down 50%"]);
    expect(summarise([]).gainPercent).toBeNull();
  });
  it("doesn't count a missing price as a loss", () => {
    const s = summarise([own("A", 110, 100), own("B", null, 500)]);
    expect(s).toMatchObject({ total: 110, gain: 10, missing: 1 });
    expect(s.rows[1]).toMatchObject({ ticker: "B", weight: null, gain: null });
  });
  it("reads the private setting, even with curly quotes", () => {
    expect(readHoldings('[{“ticker”:“tsco.l”,"quantity":10,"cost":40}]')).toEqual({ holdings: [{ ticker: "TSCO.L", quantity: 10, cost: 40 }], problem: null });
    expect(readHoldings(undefined).problem).toBe("missing");
    for (const bad of ["{", '[{"ticker":"A","quantity":-1}]', '[{"ticker":"../x","quantity":1}]']) expect(readHoldings(bad).problem).toBe("invalid");
  });
  it("values past days in pounds, from the first day every holding had a price", () => {
    const days = ["2026-01-01", "2026-01-02", "2026-01-03"].map((date, i) => ({ date, value: 100 + i }));
    const history = pastValue([
      { quantity: 2, prices: [{ date: "2026-01-01", value: 10 }, { date: "2026-01-03", value: 12 }], rates: null },
      { quantity: 1, prices: [{ date: "2026-01-02", value: 50 }], rates: [{ date: "2026-01-01", value: 0.8 }] },
    ], days);
    expect(history).toEqual([{ date: "2026-01-02", portfolio: 60, benchmark: 101 }, { date: "2026-01-03", portfolio: 64, benchmark: 102 }]);
  });
});

it("survives damaged browser storage", () => {
  expect(visits("not json")).toEqual({});
  expect(visits('{"Dashboard":3,"x":"y"}')).toEqual({ Dashboard: 3 });
});
