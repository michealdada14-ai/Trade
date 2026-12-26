import type { Company, FinancialYear } from "@/lib/data/types";
import { show } from "@/lib/format";
import { isBank, type Metric } from "./metrics";
import type { Risk } from "./risks";
import type { Ratio } from "./valuation";

/** Two scores out of 100, built from fixed rules. Every part shows its weight and the figures behind it. */
export type Part = { name: string; weight: number; score: number | null; why: string };
export type Score = { total: number | null; parts: Part[] };
export type Band = "Strong" | "Good" | "Mixed" | "Weak";
export const band = (total: number): Band => (total >= 75 ? "Strong" : total >= 55 ? "Good" : total >= 40 ? "Mixed" : "Weak");

type Reading = { value: number | null | undefined; from: number; to: number; say: (v: number) => string };
const percent = (v: number) => show(v, { kind: "percent" });

/** `from` scores 0 and `to` scores 100, with everything between in proportion. */
const points = ({ from, to }: Reading, v: number) => Math.min(1, Math.max(0, (v - from) / (to - from))) * 100;

function part(name: string, weight: number, readings: Reading[]): Part {
  const known = readings.flatMap((r) => (r.value == null || !Number.isFinite(r.value) ? [] : [{ r, v: r.value }]));
  if (!known.length) return { name, weight, score: null, why: "Not enough data, so it isn't counted." };
  return { name, weight, score: Math.round(known.reduce((sum, { r, v }) => sum + points(r, v), 0) / known.length), why: `${known.map(({ r, v }) => r.say(v)).join(", ")}.` };
}

/** Missing parts share their weight among the rest. With under 60% of the weight known, there's no score. */
function total(parts: Part[]): Score {
  const known = parts.filter((p) => p.score !== null);
  const weight = known.reduce((sum, p) => sum + p.weight, 0);
  return { parts, total: weight < 60 ? null : Math.round(known.reduce((sum, p) => sum + (p.score ?? 0) * p.weight, 0) / weight) };
}

export function quality(company: Company, years: FinancialYear[], all: Metric[]): Score {
  const find = (key: string) => all.find((m) => m.key === key);
  const latest = (key: string) => find(key)?.latest;
  const growth = (key: string) => { const s = find(key)?.spans; return s?.[3].value ?? s?.[1].value; };
  const bank = isBank(company.profile.industry, years);
  const first = years.at(-4)?.lines.dilutedShares;
  const last = years.at(-1)?.lines.dilutedShares;
  const margins = years.flatMap((y) => (y.lines.revenue && y.lines.operatingIncome !== null ? [y.lines.operatingIncome / y.lines.revenue] : []));
  const lowest = margins.length >= 3 ? Math.min(...margins) : null;
  const loss = (years.at(-1)?.lines.netIncome ?? 0) < 0;
  const end = years.at(-1)?.lines;
  const onAssets = end?.totalAssets && end.netIncome !== null ? end.netIncome / end.totalAssets : null;
  return total([
    part("Profitability", 25, [
      ...(bank ? [] : [{ value: latest("operatingMargin"), from: 0, to: 0.25, say: (v: number) => `operating margin ${percent(v)}` }]),
      { value: latest("roe") ?? (loss ? -1 : null), from: 0.03, to: 0.2, say: (v) => (v === -1 ? "losing money" : `return on equity ${percent(v)}`) },
    ]),
    part("Financial health", 25, bank ? [] : [
      { value: latest("debtToEquity"), from: 2.5, to: 0.3, say: (v) => `debt ${v.toFixed(1)}x equity` },
      { value: latest("interestCover") ?? (loss ? 0 : null), from: 1, to: 10, say: (v) => (v > 0 ? `profit covers interest ${v > 100 ? "over 100" : v.toFixed(1)}x` : "no profit to cover interest") },
      { value: latest("currentRatio"), from: 0.6, to: 1.8, say: (v) => `short-term assets ${v.toFixed(1)}x bills` },
    ]),
    part("Growth", 20, [
      { value: growth("revenue"), from: 0, to: 0.15, say: (v) => `sales ${show(v, { kind: "percent" })} a year` },
      { value: loss ? -1 : growth("eps"), from: 0, to: 0.15, say: (v) => (v === -1 ? "no profit to grow" : `earnings per share ${percent(v)} a year`) },
    ]),
    part("Management efficiency", 15, [
      { value: bank ? onAssets : latest("roic"), from: bank ? 0.002 : 0.04, to: bank ? 0.013 : 0.2, say: (v) => `return on ${bank ? "assets" : "invested money"} ${percent(v)}` },
      { value: first && last ? (last / first) ** (1 / 3) - 1 : null, from: 0.06, to: -0.01, say: (v) => `share count ${v >= 0 ? "up" : "down"} ${percent(Math.abs(v))} a year` },
    ]),
    part("Signs of an advantage", 15, bank ? [] : [
      { value: latest("grossMargin"), from: 0.15, to: 0.6, say: (v) => `gross margin ${percent(v)}` },
      { value: lowest, from: 0, to: 0.2, say: (v) => `lowest operating margin in ${margins.length} years ${percent(v)}` },
    ]),
  ]);
}

type Price = { ratios: Ratio[]; safety: number | null; yearly: number | null; profitable: boolean | null };

export function attractiveness(company: Company, found: Risk[], price: Price): Score {
  const ratio = (name: string) => price.ratios.find((r) => r.name === name)?.value;
  const expected = company.snapshot?.expected;
  const loss = price.profitable === false;
  const serious = found.filter((r) => r.level === "serious").length;
  const watch = found.filter((r) => r.level === "watch").length;
  return total([
    part("Valuation", 25, [
      { value: ratio("Forward P/E") ?? ratio("P/E") ?? (loss ? 99 : null), from: 35, to: 10, say: (v) => (v === 99 ? "no profit to value" : `${ratio("Forward P/E") ? "forward P/E" : "P/E"} ${v.toFixed(1)}x`) },
      { value: ratio("Free cash flow yield"), from: 0, to: 0.07, say: (v) => `free cash flow yield ${percent(v)}` },
    ]),
    part("Expected return", 25, [{ value: price.yearly, from: 0.02, to: 0.15, say: (v) => `base case ${v < 0 ? "-" : ""}${percent(Math.abs(v))} a year over 10 years` }]),
    part("Margin of safety", 20, [{ value: loss ? -9 : price.safety, from: -0.3, to: 0.3, say: (v) => (v === -9 ? "losing money, so no reliable fair value" : v >= 0 ? `${percent(v)} below fair value` : `price is ${percent(-v)} above fair value`) }]),
    part("Financial risk", 15, [{ value: found.length ? serious * 25 + watch * 10 : null, from: 100, to: 0, say: () => `${serious} serious ${serious === 1 ? "warning" : "warnings"}, ${watch} to watch` }]),
    part("Growth prospects", 15, [
      { value: expected?.revenueGrowth, from: 0, to: 0.15, say: (v) => `analysts expect sales to grow ${percent(v)} next year` },
      { value: (expected?.forwardPE ?? 0) > 0 ? expected?.earningsGrowth : null, // growth from a loss means nothing
        from: 0, to: 0.2, say: (v) => `and earnings ${percent(v)}` },
    ]),
  ]);
}
