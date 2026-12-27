import type { Find } from "./search";

/** How risky a find is next to the others. It adds up things that tend to make a share swing or disappoint. No network calls here. */
export type Risk = { level: "lower" | "medium" | "higher"; points: number; bad: string[]; good: string[] };

export function riskOf(f: Pick<Find, "cheap" | "cycles" | "facts">): Risk | null {
  const x = f.facts;
  if (!x) return null; // found before these were noted, so it can't be placed yet
  const bad: string[] = [];
  const good: string[] = [];
  let points = 0;
  const add = (n: number, text: string) => { points += n; bad.push(text); };
  if (x.size !== null && x.size >= 10e9) good.push("a large company"); else if (x.size !== null && x.size >= 1e9) add(1, "medium-sized"); else add(2, "a small company");
  const fall = `${Math.round(Math.abs(x.fall ?? 0) * 100)}%`;
  if (x.years < 3 || x.fall === null) add(2, "a short price history"); else if (x.fall <= -0.6) add(2, `its price once fell ${fall}`); else if (x.fall <= -0.4) add(1, `its price once fell ${fall}`); else good.push(`its worst fall was ${fall}`);
  if (x.warnings >= 4) add(2, `${x.warnings} things to watch`); else if (x.warnings >= 2) add(1, `${x.warnings} things to watch`); else good.push(x.warnings ? "one thing to watch" : "no warnings");
  if (f.cycles) add(2, "profits that depend on oil, gold or metals");
  if (f.cheap) add(1, "suspiciously cheap");
  const steady = points <= 1 && !f.cheap && x.fall !== null && x.fall > -0.4; // a hard fall or an odd price always rules it out
  return { level: steady ? "lower" : points <= 3 ? "medium" : "higher", points, bad, good };
}

export const VIEWS = {
  best: { name: "Best rated", means: "Highest rating first." },
  safest: { name: "Least risky", means: "Least risky first, with the riskiest left out. No single company is safe, and any of them can halve." },
  large: { name: "Large companies", means: "Worth over $10 billion. They tend to be steadier, but often grow more slowly." },
  income: { name: "Pays dividends", means: "Paid at least 2% of today's price over the past year, highest first. A very high figure can mean a cut is expected." },
  uk: { name: "UK", means: "Listed in London. Usually no currency fee, but most have 0.5% stamp duty when you buy." },
  us: { name: "US", means: "Listed in America. Trading 212 normally charges a small currency fee, and the exchange rate affects what you make." },
} as const;
export type View = keyof typeof VIEWS;
export const viewOf = (text: unknown): View => (typeof text === "string" && text in VIEWS ? (text as View) : "best");

export function pick<T extends Pick<Find, "ticker" | "cheap" | "cycles" | "facts">>(finds: T[], view: View): T[] {
  const london = (f: T) => f.ticker.endsWith(".L");
  if (view === "safest") return finds.flatMap((f) => { const r = riskOf(f); return r && r.level !== "higher" ? [{ f, points: r.points }] : []; }).sort((a, b) => a.points - b.points).map(({ f }) => f);
  if (view === "large") return finds.filter((f) => (f.facts?.size ?? 0) >= 10e9);
  if (view === "income") return finds.filter((f) => (f.facts?.pays ?? 0) >= 0.02).sort((a, b) => (b.facts?.pays ?? 0) - (a.facts?.pays ?? 0));
  return view === "best" ? finds : finds.filter((f) => london(f) === (view === "uk"));
}
