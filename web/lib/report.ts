import "server-only";
import { cache } from "react";
import { findCompany } from "./company";
import { data, rate } from "./data";
import type { Company, FinancialYear } from "./data/types";
import { outlook, outlooks } from "./engine/forecast";
import type { Facts } from "./engine/ideas";
import { metrics } from "./engine/metrics";
import { risks } from "./engine/risks";
import { attractiveness, quality } from "./engine/scores";
import { fairValue, judge, ratios, setUp } from "./engine/valuation";
import { loadPortfolio } from "./holdings";
import { readSaved } from "./store";

/** Everything the engine works out about one company, so every page shows the same answer. */
export async function reportOn(company: Company, years: FinancialYear[]) {
  const accounts = company.snapshot?.currency ?? years.at(-1)?.origin.currency ?? "USD";
  const [toPrice, toDollars] = await Promise.all([rate(accounts, company.price.currency ?? accounts), rate(accounts, "USD")]);
  const recent = years.slice(-4); // US companies have a longer history, but every company is valued and scored on the same number of years
  const all = metrics(years, company.profile.industry);
  const found = risks(company, years, all);
  const list = ratios(company, years, toPrice);
  const { blocked, setup } = { setup: null, ...setUp(company, recent, toPrice, toDollars) };
  const fair = setup?.profitable ? fairValue(setup.inputs, setup.cases.base) : null;
  const verdict = fair === null ? null : judge(company.price.value, fair);
  const yearly = setup ? (outlook(setup.inputs, outlooks(setup).base).at(-1)?.yearly ?? null) : null;
  return {
    company, years, accounts, toPrice, metrics: all, risks: found, ratios: list, blocked, setup, verdict, fair: verdict ? fair : null,
    quality: quality(company, recent, all),
    attractiveness: attractiveness(company, found, { ratios: list, safety: verdict?.safety ?? (setup?.profitable ? -1 : null), yearly, profitable: setup?.profitable ?? null }),
  };
}
export type Report = Awaited<ReturnType<typeof reportOn>>;

/** What the suggestion rules need to know. */
export const factsOf = ({ company, quality: q, attractiveness: a, risks: r, verdict }: Report): Facts => ({
  name: company.name, ticker: company.ticker, quality: q.total, attractiveness: a.total, serious: r.filter((x) => x.level === "serious").length, price: company.price.value, entry: verdict?.buyBelow ?? null, cheap: verdict?.tooGood || company.price.value < 0.5 * Math.max(...company.history.map((p) => p.value), 0), currency: company.quotedIn,
});

/** null when there's no such company, it's a fund, or it has no accounts. Throws if figures didn't load, so half a report never looks like a whole one. */
export const loadReport = cache(async (ticker: string): Promise<Report | null> => {
  const company = await findCompany(ticker);
  if (!company || company.kind === "Fund") return null;
  if (company.partial) throw new Error("The company's details didn't load");
  const years = await data.financials(company.ticker);
  return years.length ? reportOn(company, years) : null;
});

/** Reports for the companies you own, then the ones you watch. Any that fail are left out and counted. */
export const loadTracked = cache(async () => {
  const [{ companies, problem, lost }, { state }] = await Promise.all([loadPortfolio(), readSaved()]);
  const owned = companies.map((c) => c.ticker);
  const tickers = [...new Set([...owned, ...state.watchlist.map((w) => w.ticker)])];
  const loaded = await Promise.all(tickers.map((t) => loadReport(t).catch(() => "failed" as const)));
  const rows = loaded.filter((r) => r !== null && r !== "failed").map((report) => ({ ...report, owned: owned.includes(report.company.ticker) }));
  return { rows, problem: tickers.length || lost ? null : problem, failed: lost + loaded.filter((r) => r === "failed").length };
});
