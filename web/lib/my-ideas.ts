import "server-only";
import { cache } from "react";
import { byUrgency, callOf, type Idea, type Position, positionOf, ratingOf, suggest } from "./engine/ideas";
import { byNeed, type Part, partWith } from "./engine/part";
import type { Reason } from "./engine/reasons";
import { add, EMPTY_LEDGER, Ledger } from "./engine/record";
import { loadPortfolio } from "./holdings";
import { lookInside } from "./look-inside";
import { summarise } from "./portfolio";
import { readReasons } from "./reasons";
import { factsOf, loadReport, type Report } from "./report";
import { canSave, readSaved, storedFile } from "./store";

export type Held = { position: Position; weight: number; total: number };
export type Suggestion = { report: Report; idea: Idea; held?: Held };

/** What the rules say about each company you own. The Suggestions and Next investment pages share it, so they never disagree. */
export const loadMine = cache(async () => {
  const portfolio = await loadPortfolio();
  const { rows, total, missing } = summarise(portfolio.holdings);
  if (!rows.length || missing) return { ...portfolio, rows, total, missing, weights: {} as { [ticker: string]: number }, sectors: [], mine: [] as Suggestion[], skipped: [], funds: 0 };
  const [{ weights, sectors }, reports] = await Promise.all([lookInside(rows), Promise.all(rows.map((h) => (h.kind === "Company" && h.known !== false ? loadReport(h.ticker).catch(() => null) : null)))]);
  const mine = rows.flatMap((h, i): Suggestion[] => {
    const report = reports[i];
    if (!report) return [];
    const weight = weights[report.company.ticker] ?? 0;
    const position = positionOf(h);
    return [{ report, idea: suggest(factsOf(report), weight, total, position), held: position ? { position, weight, total } : undefined }];
  }).sort((x, y) => byUrgency(x.idea, y.idea));
  return {
    ...portfolio, rows, total, missing, weights, sectors, mine,
    skipped: rows.filter((h, i) => h.kind === "Company" && !reports[i]), funds: rows.filter((h) => h.kind === "Fund").reduce((sum, h) => sum + (h.weight ?? 0), 0),
  };
});

/** Companies on your watchlist that you don't own. */
export async function loadWatched(owned: string[], weights: { [ticker: string]: number }, total: number): Promise<Suggestion[]> {
  const { state } = await readSaved();
  const reports = await Promise.all(state.watchlist.filter((w) => !owned.includes(w.ticker)).map((w) => loadReport(w.ticker).catch(() => null)));
  return reports.filter((r) => r !== null).map((report) => ({ report, idea: suggest(factsOf(report), weights[report.company.ticker] ?? 0, total) }));
}

const ledger = storedFile("record.json", (text) => (text === null ? EMPTY_LEDGER : Ledger.parse(JSON.parse(text))));
export const readLedger = cache(ledger.read);
export const changeLedger = ledger.change;
let saving: Promise<void> = Promise.resolve();
/** Notes what was suggested, so the Track record page can check it later. One save at a time, because the page has two lists that finish together. */
export const remember = (list: Suggestion[]): Promise<void> => (saving = saving.then(() => note(list)));

/** A failure here never affects the page. */
async function note(list: Suggestion[]): Promise<void> {
  if (!canSave()) return;
  const seen = list.map(({ report, idea }) => ({ ticker: report.company.ticker, name: report.company.name, label: idea.label }));
  const today = new Date().toISOString().slice(0, 10);
  try {
    const now = await ledger.read();
    if (add(now, seen, today) !== now) await ledger.change((latest) => add(latest, seen, today));
  } catch (error) { console.error("The track record didn't save:", error instanceof Error ? error.message.slice(0, 200) : "unknown"); }
}

/** What you own, for judging one company at a time. null if your portfolio didn't load. */
const around = cache(async () => {
  const { holdings, lost, problem } = await loadPortfolio();
  const { rows, total, missing } = summarise(holdings);
  if (missing || lost || (!rows.length && problem === "invalid")) return null;
  return { rows, total, weights: rows.length ? (await lookInside(rows)).weights : {} };
});

/** The suggestion for one company. If your portfolio didn't load, it's judged on the company alone and `alone` says so. */
export async function ideaFor(report: Report) {
  const facts = factsOf(report);
  const mine = await around().catch(() => null);
  const holding = mine?.rows.find((r) => r.ticker === facts.ticker);
  const [weight, total] = [mine?.weights[facts.ticker] ?? 0, mine?.total ?? 0];
  const position = holding ? positionOf(holding) : null;
  const idea = suggest(facts, weight, total, position);
  const call = callOf(idea, facts, Boolean(holding));
  return { idea, call, rating: ratingOf(call, facts, idea.label), weight, held: position ? { position, weight, total } : undefined, owned: Boolean(holding), alone: mine === null };
}

/** Companies you own that it may be time to sell, trim or look at again, most pressing first. */
export type Parting = Suggestion & { part: Part; wrong: string | null };
export async function partings(mine: Suggestion[]): Promise<Parting[]> {
  const { list } = await readReasons().catch(() => ({ list: [] as Reason[] }));
  return mine.flatMap((s): Parting[] => {
    const reason = list.find((r) => r.ticker === s.report.company.ticker);
    const part = s.held && partWith(factsOf(s.report), s.held.weight, s.held.total, s.held.position, { fair: s.report.fair, qualityThen: reason?.then.quality });
    return part ? [{ ...s, part, wrong: reason?.wrong ?? null }] : [];
  }).sort((x, y) => byNeed(x.part, y.part));
}
