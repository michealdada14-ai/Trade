import { beforeEach, describe, expect, it, vi } from "vitest";
import { visits } from "@/lib/browser-store";
import { clearFailures, isBlocked, recordFailure } from "@/lib/auth/limit";
import { createToken, isConfigured, passwordMatches, safePath, setupProblem, tokenIsValid } from "@/lib/auth/session";
import { mockProvider, series } from "@/lib/data/mock";
import { attention, summarise } from "@/lib/portfolio";

const PASSWORD = "a long test password";
beforeEach(() => vi.stubEnv("APP_PASSWORD", PASSWORD));

describe("private access", () => {
  it("accepts only the right password and genuine sessions", () => {
    expect(passwordMatches(PASSWORD)).toBe(true);
    expect(passwordMatches(PASSWORD + "x")).toBe(false);
    const token = createToken();
    expect(tokenIsValid(token)).toBe(true);
    const [expires, nonce, signature] = token.split(".");
    for (const bad of [undefined, "", "a.b.c", `${Number(expires) + 1}.${nonce}.${signature}`, `${token}.x`]) expect(tokenIsValid(bad)).toBe(false);
  });
  it("expires sessions, and changing the password ends them", () => {
    expect(tokenIsValid(createToken(Date.now() - 31 * 86_400_000))).toBe(false);
    const token = createToken();
    vi.stubEnv("APP_PASSWORD", "a different password");
    expect(tokenIsValid(token)).toBe(false);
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
    expect(safePath("/analyse/ALBN.L?x=1")).toBe("/analyse/ALBN.L?x=1");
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
  it("adds up and flags large and falling positions", async () => {
    const { holdings } = await mockProvider.portfolio();
    const s = summarise(holdings);
    expect(s.total).toBe(10_000);
    expect(s.rows.reduce((sum, r) => sum + r.weight, 0)).toBeCloseTo(1);
    expect(attention(holdings).map((n) => n.title)).toContain("Orbital Dynamics is down 45%");
    expect(attention(holdings).some((n) => n.title.includes("Global Index Fund"))).toBe(false);
    expect(summarise([]).gainPercent).toBeNull();
  });
});

describe("sample data", () => {
  it("is repeatable, ends at the stated price and is always marked as sample", async () => {
    expect(series("x", 50, 0.1, 0.01, 30)).toEqual(series("x", 50, 0.1, 0.01, 30));
    for (const c of await mockProvider.companies()) {
      expect((await mockProvider.prices(c.ticker)).at(-1)?.value).toBe(c.price.value);
      expect(c.price.kind).toBe("sample");
    }
    expect(await mockProvider.company("NOPE")).toBeNull();
  });
  it("survives damaged browser storage", () => {
    expect(visits("not json")).toEqual({});
    expect(visits('{"Dashboard":3,"x":"y"}')).toEqual({ Dashboard: 3 });
  });
});
