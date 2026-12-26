import "server-only";
import { readAlerts } from "./alerts";
import { data } from "./data";
import { callOf, ratingOf, suggest } from "./engine/ideas";
import { loadWatched, type Suggestion } from "./my-ideas";
import { factsOf, loadReport } from "./report";
import { readSearch } from "./search";

export type Option = { ticker: string; name: string; rating: number; owned: boolean };

/** Up to three companies that are a buy at today's price: ones you own, ones you watch, and those the background search found. */
export async function elsewhere(mine: Suggestion[], owned: string[], weights: { [ticker: string]: number }, total: number): Promise<Option[]> {
  const [watched, { ideas: daily }, { finds }] = await Promise.all([loadWatched(owned, weights, total), readAlerts().catch(() => ({ ideas: [] })), readSearch().catch(() => ({ finds: [] }))]);
  const ideas = [...new Map([...daily, ...finds.slice(0, 6)].map((i) => [i.ticker, i])).values()];
  const found = await Promise.all(ideas.map(async ({ ticker, limit }): Promise<Suggestion | null> => {
    const quote = await data.quote(ticker).catch(() => null);
    if (owned.includes(ticker) || !quote || quote.price.value > limit * 1.05) return null;
    const report = await loadReport(ticker).catch(() => null);
    return report && { report, idea: suggest(factsOf(report), weights[ticker] ?? 0, total) };
  }));
  const options = [...mine, ...watched, ...found.filter((s) => s !== null)].flatMap(({ report, idea, held }): Option[] => {
    const facts = factsOf(report);
    const call = callOf(idea, facts, Boolean(held));
    return call.tone === "yes" ? [{ ticker: facts.ticker, name: facts.name, rating: ratingOf(call, facts, idea.label) ?? 0, owned: Boolean(held) }] : [];
  });
  return [...new Map(options.map((o) => [o.ticker, o])).values()].sort((a, b) => b.rating - a.rating).slice(0, 3);
}
