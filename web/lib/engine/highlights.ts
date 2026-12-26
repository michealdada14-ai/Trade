import type { FinancialYear } from "@/lib/data/types";
import { show } from "@/lib/format";
import { dividendStreak, isBank, type Metric } from "./metrics";

export type Highlight = { title: string; evidence: string };

/** Strengths from fixed rules. Each one shows the figure that triggered it. Concerns come from risks.ts. */
export function strengths(all: Metric[], years: FinancialYear[], industry: string | null): Highlight[] {
  const found: Highlight[] = [];
  const find = (key: string) => all.find((m) => m.key === key);
  const latest = (key: string) => find(key)?.latest ?? null;
  const now = years.at(-1)?.lines;
  if (!now) return found;
  const currency = years.at(-1)?.origin.currency ?? "GBP";
  const amount = (value: number) => show(value, { kind: "money", currency });
  const percent = (value: number) => show(value, { kind: "percent" });

  const sales = find("revenue")?.spans;
  const growth = sales?.[5].value ?? sales?.[3].value ?? null;
  const over = sales?.[5].value != null ? "5" : "3";
  if (growth !== null && growth >= 0.08) found.push({ title: "Sales are growing well", evidence: `Up ${percent(growth)} a year over ${over} years.` });

  const roic = latest("roic");
  if (roic !== null && roic >= 0.15) found.push({ title: "High return on the money invested", evidence: `Return on invested capital is ${percent(roic)}.` });

  const margin = find("operatingMargin");
  if (margin?.latest != null && margin.latest > 0 && margin.trend === "Improving") found.push({
    title: "Margins are widening", evidence: `Operating margin is ${percent(margin.latest)}${margin.spans[3].value === null ? "" : `, from ${percent(margin.spans[3].value)} three years ago`}.`,
  });
  if (!isBank(industry, years) && now.cash !== null && now.debt !== null && now.cash > now.debt) found.push({ title: "More cash than debt", evidence: `${amount(now.cash)} in cash against ${amount(now.debt)} of debt.` });
  if (years.length >= 8 && years.every((y) => (y.lines.netIncome ?? 0) > 0)) found.push({ title: "Profitable every year", evidence: `Made a profit in each of the last ${years.length} years.` });
  const streak = dividendStreak(years);
  if (streak >= 3) found.push({ title: "Growing dividend", evidence: `Raised ${streak} years in a row.` });
  return found;
}
