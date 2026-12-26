import "server-only";
import { cache } from "react";
import { data, rate } from "./data";
import { type Holding, pastValue, readHoldings } from "./portfolio";

/** The S&P 500 fund used for comparison. It's in pounds and reinvests its dividends. */
export const BENCHMARK = "VUAG.L";

/** One failed price never hides the rest of the portfolio. */
export const loadPortfolio = cache(async () => {
  const { holdings: owned, problem } = readHoldings(process.env.PORTFOLIO_JSON);
  const loaded = await Promise.all(owned.map(async (o) => {
    try {
      const quote = await data.quote(o.ticker);
      if (!quote) return { owned: o, quote: null, rates: null, value: null };
      const currency = quote.price.currency ?? "GBP";
      const [now, rates] = await Promise.all([rate(currency, "GBP"), currency === "GBP" ? null : data.exchange(currency, "GBP")]);
      return { owned: o, quote, rates, value: quote.price.value * o.quantity * now };
    } catch { return { owned: o, quote: null, rates: null, value: null }; }
  }));
  const holdings: Holding[] = loaded.map((l) => ({ ticker: l.owned.ticker, name: l.quote?.name ?? l.owned.ticker, kind: l.quote?.kind ?? "Company", value: l.value, cost: l.owned.cost ?? null }));
  const benchmark = owned.length ? await data.quote(BENCHMARK).catch(() => null) : null;
  const complete = loaded.every((l) => l.quote);
  const history = benchmark && complete ? pastValue(loaded.map((l) => ({ quantity: l.owned.quantity, prices: l.quote?.history ?? [], rates: l.rates })), benchmark.history) : [];
  const updated = loaded.flatMap((l) => (l.quote ? [l.quote.price.updated] : [])).sort().at(0) ?? null;
  return { problem, holdings, history, updated, companies: loaded.flatMap((l) => (l.quote?.kind === "Company" ? [l.quote] : [])) };
});
