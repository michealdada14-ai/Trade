import type { Holding } from "./data/types";

export type Note = { level: "warning" | "info"; title: string; detail: string };

export const MAX_COMPANY = 0.08;

export function summarise(holdings: Holding[]) {
  const total = holdings.reduce((sum, h) => sum + h.value.value, 0);
  const cost = holdings.reduce((sum, h) => sum + h.cost.value, 0);
  const rows = holdings
    .map((h) => ({ ...h, weight: total ? h.value.value / total : 0, gain: h.cost.value ? h.value.value / h.cost.value - 1 : null }))
    .sort((a, b) => b.weight - a.weight);
  return { total, cost, gain: total - cost, gainPercent: cost ? total / cost - 1 : null, rows };
}

/** Plain rules, so it's always clear why something was flagged. */
export function attention(holdings: Holding[]): Note[] {
  const notes: Note[] = [];
  for (const h of summarise(holdings).rows) {
    if (h.kind !== "Company") continue;
    if (h.weight > MAX_COMPANY) notes.push({
      level: "warning", title: `${h.name} is a large position`,
      detail: `It's ${(h.weight * 100).toFixed(0)}% of your portfolio. The guide is ${MAX_COMPANY * 100}% or less in one company.`,
    });
    if (h.gain !== null && h.gain < -0.3) notes.push({
      level: "warning", title: `${h.name} is down ${Math.abs(h.gain * 100).toFixed(0)}%`,
      detail: "Check whether the reasons you bought it are still true.",
    });
  }
  return notes;
}

