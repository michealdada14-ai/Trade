import "server-only";
import { cache } from "react";
import { data, rate } from "./data";
import { type Holding, pastValue } from "./portfolio";
import { readSaved } from "./store";

/** The S&P 500 fund used for comparison. It's in pounds and reinvests its dividends. */
export const BENCHMARK = "VUAG.L";

/** One failed price never hides the rest of the portfolio. */
export const loadPortfolio = cache(async () => {
  const { state: { holdings: owned }, problem } = await readSaved();
  const loaded = await Promise.all(owned.map(async (o) => {
    try {
      const quote = await data.quote(o.ticker);
      if (!quote) return { owned: o, quote: null, rates: null, value: null, income: 0 };
      const currency = quote.price.currency ?? "GBP";
      const [now, rates] = await Promise.all([rate(currency, "GBP"), currency === "GBP" ? null : data.exchange(currency, "GBP")]);
      const yearAgo = new Date(Date.now() - 365 * 86_400_000).toISOString().slice(0, 10);
      const paid = quote.dividends.filter((d) => d.date > yearAgo).reduce((sum, d) => sum + d.amount, 0);
      return { owned: o, quote, rates, value: quote.price.value * o.quantity * now, income: paid * o.quantity * now };
    } catch { return { owned: o, quote: null, rates: null, value: null, income: 0 }; }
  }));
  const holdings: Holding[] = loaded.map((l) => ({ ticker: l.owned.ticker, name: l.quote?.name ?? l.owned.ticker, kind: l.quote?.kind ?? "Company", quantity: l.owned.quantity, value: l.value, cost: l.owned.cost ?? null }));
  const benchmark = owned.length ? await data.quote(BENCHMARK).catch(() => null) : null;
  const complete = loaded.every((l) => l.quote);
  const history = benchmark && complete ? pastValue(loaded.map((l) => ({ quantity: l.owned.quantity, prices: l.quote?.history ?? [], rates: l.rates })), benchmark.history) : [];
  const updated = loaded.flatMap((l) => (l.quote ? [l.quote.price.updated] : [])).sort().at(0) ?? null;
  const income = loaded.reduce((sum, l) => sum + l.income, 0);
  return { problem, holdings, history, updated, income, companies: loaded.flatMap((l) => (l.quote?.kind === "Company" ? [l.quote] : [])) };
});
