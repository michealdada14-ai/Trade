import type { Company, FinancialYear } from "@/lib/data/types";
import { day, show } from "@/lib/format";
import { isBank, type Metric } from "./metrics";

export type Level = "serious" | "watch" | "fine";
export type Risk = { title: string; level: Level; evidence: string };

/** Fixed checks. Passed ones are listed too, so you can see what was looked at. A check without data is left out. */
export function risks(company: Company, years: FinancialYear[], all: Metric[]): Risk[] {
  const now = years.at(-1)?.lines;
  const currency = years.at(-1)?.origin.currency ?? "GBP";
  const bank = isBank(company.profile.industry, years);
  const amount = (v: number) => show(v, { kind: "money", currency });
  const percent = (v: number) => show(v, { kind: "percent" });
  const find = (key: string) => all.find((m) => m.key === key);
  const latest = (key: string) => find(key)?.latest ?? null;
  const found: Risk[] = [];
  /** `value` null skips the check. Otherwise the first matching level wins. */
  const check = (value: number | null | undefined, serious: (v: number) => boolean, watch: (v: number) => boolean, titles: [bad: string, good: string], evidence: (v: number) => string) => {
    if (value == null || !Number.isFinite(value)) return;
    const level: Level = serious(value) ? "serious" : watch(value) ? "watch" : "fine";
    found.push({ title: level === "fine" ? titles[1] : titles[0], level, evidence: evidence(value) });
  };

  check(now?.netIncome, (v) => v < 0, () => false, ["Losing money", "Making a profit"], (v) => `${v < 0 ? "Lost" : "Made"} ${amount(Math.abs(v))} last financial year.`);
  if (!bank && now) {
    const { freeCashFlow: free, cash } = now;
    if (free !== null && free < 0) {
      const lasts = (cash ?? 0) / -free;
      found.push({ title: "Spending more cash than it makes", level: lasts < 2 ? "serious" : "watch", evidence: `${amount(-free)} went out last year. Its ${amount(cash ?? 0)} of cash at the year end would cover about ${lasts.toFixed(1)} years of that.` });
    } else if (free !== null) found.push({ title: "Makes more cash than it spends", level: "fine", evidence: `${amount(free)} of free cash flow last year.` });

    if (now.equity !== null && now.equity <= 0) found.push({ title: "Owes more than it owns", level: "watch", evidence: `Shareholders' equity is ${amount(now.equity)}. That can come from losses or from buying back a lot of shares.` });
    else check(latest("debtToEquity"), (v) => v > 2.5, (v) => v > 1.5, ["High debt", "Debt looks manageable"], (v) => `Debt is ${v.toFixed(1)} times shareholders' equity.`);
    check(latest("interestCover"), (v) => v < 1.5, (v) => v < 4, ["Interest is hard to cover", "Interest is well covered"], (v) => `Operating profit covers interest ${v.toFixed(1)} times.`);
    check(latest("currentRatio"), (v) => v < 0.5, (v) => v < 0.8, ["Bills due soon could be tight", "Can pay its bills this year"], (v) => `It has ${v.toFixed(1)} in cash, stock and money owed to it for every 1 due within a year.`);
    if (now.netIncome && now.netIncome > 0 && free !== null) check(free / now.netIncome, (v) => v < 0.2, (v) => v < 0.6, ["Profits aren't turning into cash", "Profits are backed by cash"], (v) => `The cash left over was ${percent(v)} of its profit.`);
  }
  const sales = find("revenue")?.spans;
  check(sales?.[1].value, (v) => v < -0.1, (v) => v < -0.02, ["Sales fell last year", "Sales held up last year"], (v) => `${v < 0 ? "Down" : "Up"} ${percent(Math.abs(v))}.`);
  const margin = find("operatingMargin");
  const before = margin?.spans[3].value ?? null;
  if (margin?.latest != null && margin.latest > 0 && before !== null) check(margin.latest - before, (v) => v < -0.08, (v) => v < -0.02, ["Margins are shrinking", "Margins are holding up"], () => `It keeps ${percent(margin.latest ?? 0)} of its sales as profit before interest and tax, against ${percent(before)} three years earlier. This is its operating margin.`);

  const margins = bank ? [] : years.flatMap((y) => (y.lines.revenue && y.lines.operatingIncome !== null ? [y.lines.operatingIncome / y.lines.revenue] : []));
  const [peak, low] = [margins.at(-1) ?? 0, Math.min(...margins)];
  if (margins.length >= 3 && peak > 0.1) check(low / peak, (v) => v < 0, (v) => v < 0.5, ["Profits swing a lot, and may be near a peak", "Profits have been fairly steady"], (v) => `Operating margin is ${percent(peak)} now, and was ${percent(low)} at its lowest in ${margins.length} years.${v < 0.5 ? " A low P/E can mislead when profits are unusually high." : ""}`);

  const [end, start] = [now?.dilutedShares, years.at(-4)?.lines.dilutedShares];
  const span = years.length >= 4 ? 3 : 0;
  if (end && start && span) check((end / start) ** (1 / span) - 1, (v) => v > 0.1, (v) => v > 0.03, ["Your share of the company is shrinking", "Little or no dilution"], (v) => `The number of shares ${v >= 0 ? "grew" : "fell"} ${percent(Math.abs(v))} a year over 3 years.`);
  if (now?.revenue && now.stockPay !== null) check(now.stockPay / now.revenue, (v) => v > 0.25, (v) => v > 0.1, ["Pays staff heavily in shares", "Modest share-based pay"], (v) => `Share-based pay is ${percent(v)} of sales.`);
  check(latest("payout"), (v) => v > 1, (v) => v > 0.8, ["The dividend looks stretched", "The dividend is covered"], (v) => `It uses ${percent(v)} of profit.`);

  const merged = company.splits.filter((s) => s.ratio < 1);
  if (merged.length) found.push({ title: "Has merged its shares to lift the price", level: "serious", evidence: `${merged.length === 1 ? "Once" : `${merged.length} times`} in 5 years, last on ${day(merged.at(-1)?.date ?? "")}. Companies often do this after a steep fall.` });
  if (company.kind === "Company") {
    check(company.snapshot?.marketCap, (v) => v < 100e6, (v) => v < 1e9, ["A very small company", "A sizeable company"], (v) => `Worth ${show(v, { kind: "money", currency: company.price.currency ?? "GBP" })}. Smaller companies fail more often and can be hard to sell.`);
    const s = company.snapshot;
    if (s?.marketCap && s.revenue && s.currency === company.price.currency) check(s.marketCap / s.revenue, (v) => v > 25, (v) => v > 12, ["The price needs a lot to go right", "The price doesn't look extreme against sales"], (v) => `It costs ${v.toFixed(1)} times its yearly sales.`);
  }
  if (company.history.length > 250) check(worstFall(company.history.map((p) => p.value)), (v) => v > 0.7, (v) => v > 0.45, ["The share price has fallen hard before", "No extreme falls recently"], (v) => `Its worst fall from a high was ${v > 0.99 ? "over 99%" : percent(v)} in the last ${Math.max(1, Math.round(company.history.length / 252))} years.`);
  const order: Level[] = ["serious", "watch", "fine"];
  return found.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level));
}

export function worstFall(prices: number[]): number {
  let [high, worst] = [0, 0];
  for (const p of prices) { high = Math.max(high, p); if (high) worst = Math.max(worst, 1 - p / high); }
  return worst;
}
