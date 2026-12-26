import "server-only";
import { cache } from "react";
import { loadBroker, type Trouble } from "./broker";
import { fromCode } from "./broker-parse";
import { data, rate } from "./data";
import { type Holding, pastValue } from "./portfolio";
import { readSaved } from "./store";

/** The S&P 500 fund used for comparison. It's in pounds and reinvests its dividends. */
export const BENCHMARK = "VUAG.L";

type Item = { ticker: string; known: boolean; quantity: number; cost?: number; live?: { name: string; value: number; price: number; paid: number; quotedIn: string } };
/** `linked` means these came straight from Trading 212. `trouble` means it's linked but failed, so your saved list is shown instead. */
export type From = { linked: boolean; trouble: Trouble | null; cash: number | null; at: string | null };

async function items(): Promise<{ list: Item[]; problem: "missing" | "invalid" | null; from: From }> {
  const broker = await loadBroker();
  if (broker && broker.trouble === null) return {
    problem: null, from: { linked: true, trouble: null, cash: broker.cash, at: broker.at },
    list: broker.positions.map((p) => ({ ticker: p.ticker ?? fromCode(p.code), known: p.ticker !== null, quantity: p.quantity, cost: p.cost, live: { name: p.name, value: p.value, price: p.price, paid: p.paid, quotedIn: p.quotedIn } })),
  };
  const { state: { holdings }, problem } = await readSaved();
  return { list: holdings.map((h) => ({ ...h, known: true })), problem: broker ? null : problem, from: { linked: false, trouble: broker?.trouble ?? null, cash: null, at: null } };
}

/** One failed price never hides the rest of the portfolio. */
export const loadPortfolio = cache(async () => {
  const { list, problem, from } = await items();
  const loaded = await Promise.all(list.map(async (o) => {
    const plain = { owned: o, quote: null, rates: null, value: o.live?.value ?? null, income: 0 };
    if (!o.known) return plain;
    try {
      const quote = await data.quote(o.ticker);
      if (!quote) return plain;
      const currency = quote.price.currency ?? "GBP";
      const [now, rates] = await Promise.all([rate(currency, "GBP"), currency === "GBP" ? null : data.exchange(currency, "GBP")]);
      const yearAgo = new Date(Date.now() - 365 * 86_400_000).toISOString().slice(0, 10);
      const paid = quote.dividends.filter((d) => d.date > yearAgo).reduce((sum, d) => sum + d.amount, 0);
      return { owned: o, quote, rates, value: o.live?.value ?? quote.price.value * o.quantity * now, income: paid * o.quantity * now };
    } catch { return plain; }
  }));
  const holdings: Holding[] = loaded.map((l) => ({
    ticker: l.owned.ticker, name: l.quote?.name ?? l.owned.live?.name ?? l.owned.ticker, kind: l.quote?.kind ?? "Company", quantity: l.owned.quantity, value: l.value, cost: l.owned.cost ?? null, known: l.owned.known,
    each: l.owned.live ?? (l.quote ? { price: l.quote.price.value, paid: null, quotedIn: l.quote.quotedIn } : undefined),
  }));
  const benchmark = list.length ? await data.quote(BENCHMARK).catch(() => null) : null;
  const complete = loaded.every((l) => l.quote);
  const history = benchmark && complete ? pastValue(loaded.map((l) => ({ quantity: l.owned.quantity, prices: l.quote?.history ?? [], rates: l.rates })), benchmark.history) : [];
  const updated = loaded.flatMap((l) => (l.quote ? [l.quote.price.updated] : [])).sort().at(0) ?? null;
  const income = loaded.reduce((sum, l) => sum + l.income, 0);
  const lost = loaded.filter((l) => l.owned.known && !l.quote).length;
  return { problem, lost, holdings, history, updated, income, from, companies: loaded.flatMap((l) => (l.quote?.kind === "Company" ? [l.quote] : [])) };
});
