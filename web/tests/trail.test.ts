import { describe, expect, it } from "vitest";
import { above, stepsBack, visit } from "@/lib/trail";

const walk = (...urls: string[]) => urls.reduce<string[]>((t, u) => visit(t, u, false), []);
describe("the Back button", () => {
  it("skips a company's tabs and a page's filters", () => {
    expect(stepsBack(walk("/", "/finds", "/analyse/ADBE", "/analyse/ADBE/risks", "/analyse/adbe/news"))).toBe(3);
    expect(stepsBack(walk("/", "/suggestions", "/suggestions?size=small"))).toBe(2);
    expect(stepsBack(walk("/analyse/ADBE", "/analyse/NVDA"))).toBe(1);
  });
  it("has nowhere to go from the first page, so it goes up", () => { expect(stepsBack(walk("/analyse/ADBE"))).toBe(0); expect(above("/analyse/ADBE/risks")).toBe("/analyse"); expect(above("/finds")).toBe("/"); });
  it("follows you back, and copes with visiting a page twice", () => {
    expect(visit(walk("/", "/finds", "/analyse/ADBE"), "/finds", true)).toEqual(["/", "/finds"]);
    expect(stepsBack(walk("/finds", "/analyse/ADBE", "/finds"))).toBe(1);
  });
});
