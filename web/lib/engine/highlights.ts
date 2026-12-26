import type { FinancialYear } from "@/lib/data/types";
import { show } from "@/lib/format";
import { dividendStreak, isBank, type Metric } from "./metrics";

export type Highlight = { title: string; evidence: string };

/** Strengths and concerns from fixed rules. Each one shows the figure that triggered it. */
export function highlights(all: Metric[], years: FinancialYear[], industry: string | null): { strengths: Highlight[]; concerns: Highlight[] } {
  const strengths: Highlight[] = [];
  const concerns: Highlight[] = [];
  const find = (key: string) => all.find((m) => m.key === key);
  const latest = (key: string) => find(key)?.latest ?? null;
  const now = years.at(-1)?.lines;
  if (!now) return { strengths, concerns };
  const currency = years.at(-1)?.origin.currency ?? "GBP";
  const amount = (value: number) => show(value, { kind: "money", currency });
  const percent = (value: number) => show(value, { kind: "percent" });

  if (now.netIncome !== null && now.netIncome < 0) concerns.push({ title: "Losing money", evidence: `It lost ${amount(-now.netIncome)} last year.` });
  if (now.freeCashFlow !== null && now.freeCashFlow < 0) {
    const cash = now.cash ?? 0;
    concerns.push({ title: "Spending more cash than it makes", evidence: `${amount(-now.freeCashFlow)} went out last year. Its ${amount(cash)} in cash covers about ${(cash / -now.freeCashFlow).toFixed(1)} years at that rate.` });
  }

  const sales = find("revenue")?.spans;
  const growth = sales?.[5].value ?? sales?.[3].value ?? null;
  const over = sales?.[5].value != null ? "5" : "3";
  if (growth !== null && growth >= 0.08) strengths.push({ title: "Sales are growing well", evidence: `Up ${percent(growth)} a year over ${over} years.` });
  const lastYear = sales?.[1].value ?? null;
  if (lastYear !== null && lastYear < -0.02) concerns.push({ title: "Sales fell last year", evidence: `Down ${percent(-lastYear)}.` });

  const roic = latest("roic");
  if (roic !== null && roic >= 0.15) strengths.push({ title: "High return on the money invested", evidence: `Return on invested capital is ${percent(roic)}.` });
  else if (roic !== null && roic >= 0 && roic < 0.06) concerns.push({ title: "Low return on the money invested", evidence: `Return on invested capital is ${percent(roic)}.` });

  const margin = find("operatingMargin");
  if (margin?.latest != null && margin.latest > 0 && margin.trend !== "Steady" && margin.trend !== "Not enough data") {
    (margin.trend === "Improving" ? strengths : concerns).push({
      title: margin.trend === "Improving" ? "Margins are widening" : "Margins are shrinking",
      evidence: `Operating margin is ${percent(margin.latest)}${margin.spans[3].value === null ? "" : `, from ${percent(margin.spans[3].value)} three years ago`}.`,
    });
  }

  if (!isBank(industry)) {
    if (now.cash !== null && now.debt !== null && now.cash > now.debt) strengths.push({ title: "More cash than debt", evidence: `${amount(now.cash)} in cash against ${amount(now.debt)} of debt.` });
    const debt = latest("debtToEquity");
    if (now.equity !== null && now.equity <= 0) concerns.push({ title: "Owes more than it owns", evidence: `Shareholders' equity is ${amount(now.equity)}.` });
    else if (debt !== null && debt > 1.5) concerns.push({ title: "High debt", evidence: `Debt is ${debt.toFixed(1)} times shareholders' equity.` });
    const cover = latest("interestCover");
    if (cover !== null && cover >= 0 && cover < 3) concerns.push({ title: "Interest is hard to cover", evidence: `Profit covers interest ${cover.toFixed(1)} times.` });
  }

  const shares = years.map((y) => y.lines.dilutedShares);
  const [end, start] = [shares.at(-1), shares.at(-4)];
  if (end && start) {
    const rate = (end / start) ** (1 / 3) - 1;
    if (rate > 0.03) concerns.push({ title: "Your share of the company is shrinking", evidence: `The share count has grown ${percent(rate)} a year over 3 years.` });
  }
  const pay = now.stockPay !== null && now.revenue ? now.stockPay / now.revenue : 0;
  if (pay > 0.1) concerns.push({ title: "Pays staff heavily in shares", evidence: `Share-based pay is ${percent(pay)} of sales.` });

  const streak = dividendStreak(years);
  if (streak >= 5) strengths.push({ title: "Reliable dividend growth", evidence: `Raised ${streak} years in a row.` });
  const payout = latest("payout");
  if (payout !== null && payout > 0.8) concerns.push({ title: "The dividend looks stretched", evidence: `It uses ${percent(payout)} of profit.` });
  return { strengths, concerns };
}
