import "server-only";
import { cache } from "react";
import { data, rate } from "./data";
import { withoutSaving } from "./data/direct";
import { callOf, ratingOf, suggest } from "./engine/ideas";
import { junk } from "./engine/junk";
import { worstFall } from "./engine/plan";
import { interleave, nextUp, EACH_RUN, NO_SEARCH, pickFunds, record, Search } from "./engine/search";
import { inTurns } from "./new-ideas";
import { factsOf, loadReport } from "./report";
import { canSave, storedFile } from "./store";

const file = storedFile("search.json", (text) => (text === null ? NO_SEARCH : Search.parse(JSON.parse(text))));
export const readSearch = cache(file.read);

async function look(ticker: string) {
  const report = await loadReport(ticker);
  if (!report) return { ticker, find: null };
  const facts = factsOf(report);
  const idea = suggest(facts, 0, 0);
  const call = callOf(idea, facts, false);
  const rating = ratingOf(call, facts, idea.label);
  const buy = call.tone === "yes" && call.price !== null && rating !== null && junk(facts) === null;
  if (!buy) return { ticker, find: null };
  const { snapshot, price, history, dividends, profile } = report.company;
  const yearAgo = new Date(Date.now() - 365 * 86_400_000).toISOString().slice(0, 10);
  const first = history[0]?.date;
  const about = {
    size: snapshot?.marketCap ? snapshot.marketCap * (await rate(price.currency ?? "USD", "USD")) : null,
    fall: worstFall(history)?.size ?? null, years: first ? (Date.now() - Date.parse(first)) / (365.25 * 86_400_000) : 0,
    warnings: report.risks.filter((r) => r.level === "watch" && r.title !== "The share price has fallen hard before").length, // the fall is counted by itself
    pays: price.value > 0 ? dividends.filter((d) => d.date > yearAgo).reduce((sum, d) => sum + d.amount, 0) / price.value : 0,
  };
  return { ticker, find: { ticker: facts.ticker, name: facts.name, currency: facts.currency, price: facts.price, limit: call.price ?? 0, rating, cheap: Boolean(facts.cheap), cycles: ["Basic Materials", "Energy"].includes(profile.sector ?? ""), facts: about } };
}

/** One background step: the next companies in line, then the oldest finds again. It never sends notifications. */
export async function searchOn(run?: string): Promise<{ checked: number; failed: number; finds: number }> {
  if (!canSave()) return { checked: 0, failed: 0, finds: 0 };
  let now = await file.read();
  if (run && now.last?.run === run) return { checked: 0, failed: 0, finds: now.finds.length };
  const at = new Date().toISOString();
  return withoutSaving(async () => {
    if (!now.queue.length) {
      const queue = interleave(await Promise.all((["UK", "US"] as const).map((m) => data.candidates(m))));
      now = { ...now, queue, total: queue.length, started: at, laps: now.started ? now.laps + 1 : 0 };
    }
    if (now.fundsOn !== at.slice(0, 10)) {
      const funds = await data.funds().then((all) => pickFunds(all, Number(at.slice(0, 4))), () => []);
      if (funds.length) now = { ...now, funds, fundsOn: at.slice(0, 10) };
    }
    const tickers = nextUp(now);
    const results = await inTurns(tickers, 4, (t) => look(t).catch(() => null));
    const done = results.filter((r) => r !== null);
    const failed = tickers.length - done.length;
    // If most didn't load, the data service is struggling, so the same ones are tried again next time.
    const moveOn = failed <= tickers.length / 2;
    const next: Search = { ...record(now, done, at), queue: moveOn ? now.queue.slice(EACH_RUN) : now.queue, last: { at, run, checked: done.length, failed } };
    await file.change(() => next);
    return { checked: done.length, failed, finds: next.finds.length };
  });
}
